import { useEffect, useState } from "react";

import {
  cancelInternalAuditMessage,
  confirmInternalAuditMessageRead,
  createInternalAuditMessage,
  getInternalAuditMessageGroups,
  getInternalAuditMessageUsers,
  getInternalAuditMessages,
  getInternalAuditMessageRecipients,
  releaseInternalAuditMessage,
  replaceInternalAuditMessage,
  updateInternalAuditMessage,
} from "../../services/internalAuditMessagesService";

export function useInternalAuditMessages(analysisSequence) {
  const [messages, setMessages] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState(null);
  const [detail, setDetail] = useState(null);
  const [messageToCancel, setMessageToCancel] = useState(null);
  const [messageToRelease, setMessageToRelease] = useState(null);
  const [recipientGroups, setRecipientGroups] = useState([]);
  const [isLoadingRecipientGroups, setIsLoadingRecipientGroups] = useState(false);
  const [recipientGroupsError, setRecipientGroupsError] = useState("");
  const [recipientUsers, setRecipientUsers] = useState([]);
  const [isLoadingRecipientUsers, setIsLoadingRecipientUsers] = useState(false);
  const [recipientUsersError, setRecipientUsersError] = useState("");
  const [recipientsDialogMessage, setRecipientsDialogMessage] = useState(null);
  const [messageRecipients, setMessageRecipients] = useState([]);
  const [isLoadingRecipients, setIsLoadingRecipients] = useState(false);
  const [recipientsError, setRecipientsError] = useState("");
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
        return getInternalAuditMessages(analysisSequence);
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
  }, [analysisSequence, reloadKey]);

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
          analysisSequence,
          detail.sequence,
          text.trim(),
        );
        newSequence = replacement.sequence;
      } else if (detail?.sequence) {
        await updateInternalAuditMessage(analysisSequence, detail.sequence, text.trim());
      } else {
        await createInternalAuditMessage(analysisSequence, text.trim());
      }

      setDetail(null);
      if (newSequence) setSelectedSequence(newSequence);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível salvar a mensagem interna.");
    }
  }

  async function requestReleaseSelectedMessage() {
    if (!selectedMessage?.canRelease) return;

    setMessageToRelease(selectedMessage);
    setRecipientGroups([]);
    setRecipientGroupsError("");
    setRecipientUsers([]);
    setRecipientUsersError("");
    setIsLoadingRecipientGroups(true);
    setIsLoadingRecipientUsers(true);
    const [groupsResult, usersResult] = await Promise.allSettled([
      getInternalAuditMessageGroups(analysisSequence),
      getInternalAuditMessageUsers(analysisSequence),
    ]);
    if (groupsResult.status === "fulfilled") {
      setRecipientGroups(groupsResult.value || []);
    } else {
      setRecipientGroupsError(
        groupsResult.reason?.message || "Não foi possível carregar os grupos elegíveis.",
      );
    }
    if (usersResult.status === "fulfilled") {
      setRecipientUsers(usersResult.value || []);
    } else {
      setRecipientUsersError(
        usersResult.reason?.message || "Não foi possível carregar os usuários elegíveis.",
      );
    }
    setIsLoadingRecipientGroups(false);
    setIsLoadingRecipientUsers(false);
  }

  function closeReleaseDialog() {
    setMessageToRelease(null);
    setRecipientGroups([]);
    setRecipientGroupsError("");
    setRecipientUsers([]);
    setRecipientUsersError("");
  }

  async function confirmReleaseMessage({ recipientType, groupId, username }) {
    if (!messageToRelease) return;

    try {
      await releaseInternalAuditMessage(analysisSequence, messageToRelease.sequence, {
        recipientType,
        groupId,
        username,
      });
      setMessageToRelease(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível liberar a mensagem interna.");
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
      await cancelInternalAuditMessage(analysisSequence, messageToCancel.sequence);
      setMessageToCancel(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível cancelar a mensagem interna.");
    }
  }

  async function confirmSelectedMessageRead() {
    if (!selectedMessage?.canConfirmRead) return;

    try {
      const sequence = selectedMessage.sequence;
      await confirmInternalAuditMessageRead(analysisSequence, sequence);
      setDetail(null);
      refresh();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível confirmar a leitura.");
    }
  }

  async function openSelectedMessageRecipients() {
    if (!selectedMessage?.canViewRecipients) return;

    setRecipientsDialogMessage(selectedMessage);
    setMessageRecipients([]);
    setRecipientsError("");
    setIsLoadingRecipients(true);
    try {
      const recipients = await getInternalAuditMessageRecipients(
        analysisSequence,
        selectedMessage.sequence,
      );
      setMessageRecipients(recipients || []);
    } catch (requestError) {
      setRecipientsError(requestError.message || "Não foi possível carregar os destinatários.");
    } finally {
      setIsLoadingRecipients(false);
    }
  }

  function closeRecipientsDialog() {
    setRecipientsDialogMessage(null);
    setMessageRecipients([]);
    setRecipientsError("");
  }

  return {
    messages,
    selectedMessage,
    detail,
    messageToCancel,
    messageToRelease,
    recipientGroups,
    isLoadingRecipientGroups,
    recipientGroupsError,
    recipientUsers,
    isLoadingRecipientUsers,
    recipientUsersError,
    recipientsDialogMessage,
    messageRecipients,
    isLoadingRecipients,
    recipientsError,
    isLoading,
    error,
    selectMessage,
    closeDetail,
    closeCancelConfirmation,
    openNewMessage,
    editSelectedMessage,
    viewSelectedMessage,
    saveDetail,
    requestReleaseSelectedMessage,
    closeReleaseDialog,
    confirmReleaseMessage,
    requestCancelSelectedMessage,
    confirmCancelMessage,
    confirmSelectedMessageRead,
    openSelectedMessageRecipients,
    closeRecipientsDialog,
  };
}
