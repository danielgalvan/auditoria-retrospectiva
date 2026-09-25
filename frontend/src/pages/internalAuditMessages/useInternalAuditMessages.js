import { useEffect, useState } from "react";

import {
  cancelInternalAuditMessage,
  createInternalAuditMessage,
  deleteInternalAuditMessage,
  getInternalAuditMessages,
  releaseInternalAuditMessage,
  replaceInternalAuditMessage,
  updateInternalAuditMessage,
} from "../../services/internalAuditMessagesService";

export function useInternalAuditMessages(auditNumber) {
  const [messages, setMessages] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [detail, setDetail] = useState(null);
  const [messageToDelete, setMessageToDelete] = useState(null);
  const [messageToCancel, setMessageToCancel] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const selectedMessage = messages.find((message) => message.sequence === selectedSequence) || null;

  useEffect(() => {
    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active) return [];
        setIsLoading(true);
        setError("");
        return getInternalAuditMessages(auditNumber);
      })
      .then((data) => {
        if (active) setMessages(data || []);
      })
      .catch((requestError) => {
        if (active)
          setError(requestError.message || "Não foi possível carregar as mensagens internas.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [auditNumber, reloadKey]);

  function refresh() {
    setReloadKey((current) => current + 1);
  }

  function openNewMessage() {
    setDetail({ sequence: null, message: "" });
  }

  function closeDetail() {
    setDetail(null);
  }

  function selectMessage(message) {
    setSelectedSequence(message.sequence);
  }

  function editSelectedMessage() {
    if (selectedMessage) setDetail(selectedMessage);
  }

  function viewSelectedMessage() {
    if (selectedMessage) setDetail({ ...selectedMessage, viewOnly: true });
  }

  async function saveDetail(text) {
    try {
      let newSequence;
      if (detail?.sequence && detail?.released) {
        const replacement = await replaceInternalAuditMessage(
          auditNumber,
          detail.sequence,
          text.trim(),
        );
        newSequence = replacement.sequence;
      } else if (detail?.sequence) {
        await updateInternalAuditMessage(auditNumber, detail.sequence, text.trim());
      } else {
        await createInternalAuditMessage(auditNumber, text.trim());
      }

      setDetail(null);
      if (newSequence) setSelectedSequence(newSequence);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível salvar a mensagem interna.");
    }
  }

  async function releaseSelectedMessage() {
    if (!selectedMessage) return;

    try {
      await releaseInternalAuditMessage(auditNumber, selectedMessage.sequence);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível liberar a mensagem interna.");
    }
  }

  function requestDeleteSelectedMessage() {
    if (selectedMessage) setMessageToDelete(selectedMessage);
  }

  function closeDeleteConfirmation() {
    setMessageToDelete(null);
  }

  async function confirmDeleteMessage() {
    if (!messageToDelete) return;

    try {
      await deleteInternalAuditMessage(auditNumber, messageToDelete.sequence);
      setMessageToDelete(null);
      setSelectedSequence(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível excluir a mensagem interna.");
    }
  }

  function requestCancelSelectedMessage() {
    if (selectedMessage) setMessageToCancel(selectedMessage);
  }

  function closeCancelConfirmation() {
    setMessageToCancel(null);
  }

  async function confirmCancelMessage() {
    if (!messageToCancel) return;

    try {
      await cancelInternalAuditMessage(auditNumber, messageToCancel.sequence);
      setMessageToCancel(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível cancelar a mensagem interna.");
    }
  }

  return {
    messages,
    selectedMessage,
    detail,
    messageToDelete,
    messageToCancel,
    isLoading,
    error,
    selectMessage,
    closeDetail,
    closeDeleteConfirmation,
    closeCancelConfirmation,
    openNewMessage,
    editSelectedMessage,
    viewSelectedMessage,
    saveDetail,
    releaseSelectedMessage,
    requestDeleteSelectedMessage,
    confirmDeleteMessage,
    requestCancelSelectedMessage,
    confirmCancelMessage,
  };
}
