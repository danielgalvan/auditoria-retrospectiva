import { useState } from "react";

import AppDialog from "../dialog/AppDialog";
import "./InternalAuditMessageReleaseDialog.css";

function InternalAuditMessageReleaseDialog({
  message,
  groups,
  isLoadingGroups,
  groupsError,
  users,
  isLoadingUsers,
  usersError,
  onClose,
  onConfirm,
}) {
  const [recipientType, setRecipientType] = useState("all");
  const [groupId, setGroupId] = useState("");
  const [username, setUsername] = useState("");
  const requiresGroup = recipientType === "group";
  const requiresUser = recipientType === "user";

  function confirm() {
    if ((requiresGroup && !groupId) || (requiresUser && !username)) return;
    onConfirm({
      recipientType,
      groupId: requiresGroup ? Number(groupId) : null,
      username: requiresUser ? username : null,
    });
  }

  return (
    <AppDialog
      title="Liberar mensagem"
      className="internal-message-release-dialog"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="internal-message-release-confirm"
            onClick={confirm}
            disabled={
              (requiresGroup && (isLoadingGroups || !groupId)) ||
              (requiresUser && (isLoadingUsers || !username))
            }
          >
            Liberar mensagem
          </button>
        </>
      }
    >
      <p className="internal-message-release-context">
        Mensagem nº {message.sequence}. Os destinatários serão registrados no momento da liberação.
      </p>
      <div className="internal-message-release-form">
        <label htmlFor="internal-message-recipient-type">Destinatários</label>
        <select
          id="internal-message-recipient-type"
          value={recipientType}
          onChange={(event) => {
            setRecipientType(event.target.value);
            setGroupId("");
            setUsername("");
          }}
        >
          <option value="all">Todos os grupos elegíveis</option>
          <option
            value="group"
            disabled={isLoadingGroups || groups.length === 0 || Boolean(groupsError)}
          >
            Um grupo específico
          </option>
          <option
            value="user"
            disabled={isLoadingUsers || users.length === 0 || Boolean(usersError)}
          >
            Um usuário específico
          </option>
        </select>

        {requiresGroup && (
          <>
            <label htmlFor="internal-message-recipient-group">Grupo</label>
            <select
              id="internal-message-recipient-group"
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
              disabled={isLoadingGroups || Boolean(groupsError)}
            >
              <option value="">Selecione um grupo</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </>
        )}

        {requiresUser && (
          <>
            <label htmlFor="internal-message-recipient-user">Usuário</label>
            <select
              id="internal-message-recipient-user"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              disabled={isLoadingUsers || Boolean(usersError)}
            >
              <option value="">Selecione um usuário</option>
              {users.map((user) => (
                <option key={user.username} value={user.username}>
                  {user.displayName} ({user.username})
                </option>
              ))}
            </select>
          </>
        )}

        {isLoadingGroups && <p role="status">Carregando grupos elegíveis...</p>}
        {isLoadingUsers && <p role="status">Carregando usuários elegíveis...</p>}
        {groupsError && (
          <p className="internal-message-release-error" role="alert">
            {groupsError}
          </p>
        )}
        {usersError && (
          <p className="internal-message-release-error" role="alert">
            {usersError}
          </p>
        )}
        {!isLoadingGroups && !groupsError && groups.length === 0 && (
          <p className="internal-message-release-hint">
            Não há grupos elegíveis vinculados a esta análise.
          </p>
        )}
        {!isLoadingUsers && !usersError && users.length === 0 && (
          <p className="internal-message-release-hint">
            Não há usuários elegíveis vinculados aos grupos desta análise.
          </p>
        )}
        <p className="internal-message-release-hint">
          {requiresGroup
            ? "Somente usuários ativos do grupo selecionado receberão a mensagem."
            : requiresUser
              ? "Somente o usuário selecionado receberá a mensagem, se continuar elegível no momento da liberação."
              : "Todos os usuários ativos dos grupos elegíveis receberão a mensagem."}
        </p>
      </div>
    </AppDialog>
  );
}

export default InternalAuditMessageReleaseDialog;
