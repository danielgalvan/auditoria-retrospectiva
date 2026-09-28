import { useState } from "react";
import { deleteAuditMessageSend } from "../../services/auditMessageSendDeleteService";
import { createAuditMessageReceivedResponse } from "../../services/auditMessageReceivedResponseService";
import { sendAuditMessage } from "../../services/auditMessageSendService";

/** Mantém seleção e comandos de envio, resposta, exclusão e logs das mensagens. */
export function useAuditMessageWorkflow({ auditNumber, messages, onSentSaved, onSentDeleted }) {
  const [selectedSequences, setSelectedSequences] = useState({ sent: null, received: null });
  const [messageToDelete, setMessageToDelete] = useState(null);
  const [messageToRespond, setMessageToRespond] = useState(null);
  const [messageToSend, setMessageToSend] = useState(null);
  const [messageToViewLogs, setMessageToViewLogs] = useState(null);
  const [isResponding, setIsResponding] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [responseError, setResponseError] = useState("");
  const [sendError, setSendError] = useState("");
  const selectedSentMessage =
    messages.sent.find((message) => message.sequence === selectedSequences.sent) || null;
  const selectedReceivedMessage =
    messages.received.find((message) => message.sequence === selectedSequences.received) || null;
  async function deleteSelectedSentMessage() {
    if (!messageToDelete) return;
    setDeleteError("");
    try {
      await deleteAuditMessageSend(auditNumber, messageToDelete.sequence);
      onSentDeleted(messageToDelete.sequence);
      setMessageToDelete(null);
    } catch (error) {
      setDeleteError(error.message || "Não foi possível excluir a mensagem.");
    }
  }
  async function respondToReceivedMessage() {
    if (!messageToRespond) return;
    setResponseError("");
    setIsResponding(true);
    try {
      await createAuditMessageReceivedResponse(auditNumber, messageToRespond.sequence);
      setMessageToRespond(null);
      onSentSaved();
    } catch (error) {
      setResponseError(error.message || "Não foi possível responder à mensagem.");
    } finally {
      setIsResponding(false);
    }
  }
  async function sendSelectedMessage() {
    if (!messageToSend) return;
    setSendError("");
    setIsSending(true);
    try {
      await sendAuditMessage(auditNumber, messageToSend.sequence);
      setMessageToSend(null);
      onSentSaved();
    } catch (error) {
      setSendError(error.message || "Não foi possível enviar a mensagem.");
    } finally {
      setIsSending(false);
    }
  }
  return {
    selectedSentMessage,
    selectedReceivedMessage,
    selectSent: (message) =>
      setSelectedSequences((value) => ({ ...value, sent: message.sequence })),
    selectReceived: (message) =>
      setSelectedSequences((value) => ({ ...value, received: message.sequence })),
    messageToDelete,
    setMessageToDelete: (message) => {
      setDeleteError("");
      setMessageToDelete(message);
    },
    messageToRespond,
    setMessageToRespond: (message) => {
      setResponseError("");
      setMessageToRespond(message);
    },
    messageToSend,
    setMessageToSend: (message) => {
      setSendError("");
      setMessageToSend(message);
    },
    messageToViewLogs,
    setMessageToViewLogs,
    deleteError,
    responseError,
    sendError,
    isResponding,
    isSending,
    deleteSelectedSentMessage,
    respondToReceivedMessage,
    sendSelectedMessage,
  };
}
