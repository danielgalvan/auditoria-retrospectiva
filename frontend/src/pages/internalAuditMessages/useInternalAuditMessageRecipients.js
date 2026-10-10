import { useState } from "react";

import {
  getInternalAuditMessageGroups,
  getInternalAuditMessageRecipients,
  getInternalAuditMessageUsers,
  releaseInternalAuditMessage,
} from "../../services/messages/internal/internalAuditMessagesService";

export function useInternalAuditMessageRecipients(
  analysisSequence,
  selectedMessage,
  refresh,
  onError,
) {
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
      onError(requestError.message || "Não foi possível liberar a mensagem interna.");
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
    closeRecipientsDialog,
    closeReleaseDialog,
    confirmReleaseMessage,
    isLoadingRecipientGroups,
    isLoadingRecipientUsers,
    isLoadingRecipients,
    messageRecipients,
    messageToRelease,
    openSelectedMessageRecipients,
    recipientGroups,
    recipientGroupsError,
    recipientUsers,
    recipientUsersError,
    recipientsDialogMessage,
    recipientsError,
    requestReleaseSelectedMessage,
  };
}
