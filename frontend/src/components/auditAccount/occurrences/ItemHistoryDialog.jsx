import { useEffect, useMemo, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import { getAuditItemHistory } from "../../../services/audit/observations/auditItemHistoryService";
import { formatDateTime } from "../../../utils/dateTime";
import "./ItemHistoryDialog.css";

function ItemHistoryDialog({ auditNumber, item, onClose }) {
  const itemContext = useMemo(() => {
    if (item?.procedureParticipantId)
      return { procedureParticipantId: item.procedureParticipantId };
    if (item?.materialAccountId) return { materialAccountId: item.materialAccountId };
    if (item?.procedureAccountId) return { procedureAccountId: item.procedureAccountId };
    return {};
  }, [item]);
  const itemContextKey = Object.entries(itemContext)
    .map(([key, value]) => `${key}:${value}`)
    .join(":");
  const requestKey = `${auditNumber}:${itemContextKey}`;
  const [loadResult, setLoadResult] = useState({ requestKey: null, history: [], error: "" });
  const isLoading = loadResult.requestKey !== requestKey;
  const history = isLoading ? [] : loadResult.history;
  const error = isLoading ? "" : loadResult.error;

  useEffect(() => {
    let isCurrent = true;

    getAuditItemHistory(auditNumber, itemContext)
      .then((response) => {
        if (isCurrent) setLoadResult({ requestKey, history: response.history || [], error: "" });
      })
      .catch((loadError) => {
        if (isCurrent)
          setLoadResult({
            requestKey,
            history: [],
            error: loadError.message || "Não foi possível carregar o histórico do item.",
          });
      });

    return () => {
      isCurrent = false;
    };
  }, [auditNumber, itemContext, requestKey]);

  const itemDescription =
    item?.type || item?.procedureDescription || item?.materialDescription || item?.number;

  return (
    <AppDialog
      title="Histórico do item"
      subtitle={itemDescription || "Histórico Tasy"}
      className="audit-item-history-dialog"
      onClose={onClose}
      closeLabel="Fechar histórico do item"
      footer={
        <div className="audit-item-history-dialog__footer">
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
      }
    >
      {isLoading ? (
        <p className="audit-item-history-dialog__message" role="status">
          Carregando histórico...
        </p>
      ) : error ? (
        <p className="audit-item-history-dialog__message is-error" role="alert">
          {error}
        </p>
      ) : history.length === 0 ? (
        <p className="audit-item-history-dialog__message">
          Nenhum histórico registrado para este item.
        </p>
      ) : (
        <ol className="audit-item-history-list">
          {history.map((entry, index) => (
            <li key={entry.sequence || `${entry.updatedAt || "registro"}-${index}`}>
              <header>
                <strong>{entry.historyType || entry.itemType || "Registro"}</strong>
                <time>{formatDateTime(entry.updatedAt)}</time>
              </header>
              <p className="audit-item-history-list__metadata">
                {entry.group && <span>{entry.group}</span>}
                {entry.username && <span>Usuário: {entry.username}</span>}
              </p>
              {(entry.observation || entry.summary) && (
                <p className="audit-item-history-list__observation">
                  {entry.observation || entry.summary}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </AppDialog>
  );
}

export default ItemHistoryDialog;
