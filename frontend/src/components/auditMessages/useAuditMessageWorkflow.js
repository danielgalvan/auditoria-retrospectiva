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
  const selectedSentMessage =
    messages.sent.find((message) => message.sequence === selectedSequences.sent) || null;
  const selectedReceivedMessage =
    messages.received.find((message) => message.sequence === selectedSequences.received) || null;
  async function deleteSelectedSentMessage() {
    await deleteAuditMessageSend(auditNumber, messageToDelete.sequence);
    onSentDeleted(messageToDelete.sequence);
    setMessageToDelete(null);
  }
  async function respondToReceivedMessage() {
    setIsResponding(true);
    try {
      await createAuditMessageReceivedResponse(auditNumber, messageToRespond.sequence);
      setMessageToRespond(null);
      onSentSaved();
    } finally {
      setIsResponding(false);
    }
  }
  async function sendSelectedMessage() {
    setIsSending(true);
    try {
      await sendAuditMessage(auditNumber, messageToSend.sequence);
      setMessageToSend(null);
      onSentSaved();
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
    setMessageToDelete,
    messageToRespond,
    setMessageToRespond,
    messageToSend,
    setMessageToSend,
    messageToViewLogs,
    setMessageToViewLogs,
    isResponding,
    isSending,
    deleteSelectedSentMessage,
    respondToReceivedMessage,
    sendSelectedMessage,
  };
}
