import { useEffect, useMemo, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import {
  getAuditAccountOpinions,
  getAuditItemOpinions,
} from "../../../services/audit/observations/auditItemOpinionsService";
import { formatDateTime } from "../../../utils/dateTime";
import { displayValue } from "../../../utils/displayValue";
import "./ItemOpinionsDialog.css";

function ItemOpinionsDialog({ auditNumber, item, accountNumber, scope = "item", onClose }) {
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
  const requestKey =
    scope === "account"
      ? `account:${auditNumber}:${accountNumber}`
      : `item:${auditNumber}:${itemContextKey}`;
  const [loadResult, setLoadResult] = useState({ requestKey: null, opinions: [], error: "" });
  const isLoading = loadResult.requestKey !== requestKey;
  const opinions = isLoading ? [] : loadResult.opinions;
  const error = isLoading ? "" : loadResult.error;

  useEffect(() => {
    let isCurrent = true;

    const opinionsRequest =
      scope === "account"
        ? getAuditAccountOpinions(auditNumber, accountNumber)
        : getAuditItemOpinions(auditNumber, itemContext);

    opinionsRequest
      .then((response) => {
        if (isCurrent) setLoadResult({ requestKey, opinions: response.opinions || [], error: "" });
      })
      .catch((loadError) => {
        if (isCurrent)
          setLoadResult({
            requestKey,
            opinions: [],
            error: loadError.message || "Não foi possível carregar os pareceres do item.",
          });
      });

    return () => {
      isCurrent = false;
    };
  }, [accountNumber, auditNumber, itemContext, requestKey, scope]);

  const isAccountScope = scope === "account";
  const itemDescription = isAccountScope
    ? `Conta ${accountNumber}`
    : item?.type || item?.procedureDescription || item?.materialDescription;

  return (
    <AppDialog
      title={isAccountScope ? "Pareceres da conta" : "Pareceres do item"}
      subtitle={itemDescription || "Histórico de pareceres"}
      className="audit-item-opinions-dialog"
      onClose={onClose}
      closeLabel={isAccountScope ? "Fechar pareceres da conta" : "Fechar pareceres do item"}
      footer={
        <div className="audit-item-opinions-dialog__footer">
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
      }
    >
      {isLoading ? (
        <p className="audit-item-opinions-dialog__message" role="status">
          Carregando pareceres...
        </p>
      ) : error ? (
        <p className="audit-item-opinions-dialog__message is-error" role="alert">
          {error}
        </p>
      ) : opinions.length === 0 ? (
        <p className="audit-item-opinions-dialog__message">
          Nenhum parecer registrado para esta {isAccountScope ? "conta" : "item"}.
        </p>
      ) : (
        <ol className="audit-item-opinions-list">
          {opinions.map((opinion, index) => (
            <li key={`${opinion.createdAt || "parecer"}-${index}`}>
              <header>
                <strong>{displayValue(opinion.group)}</strong>
                <time>{formatDateTime(opinion.createdAt)}</time>
              </header>
              <p className="audit-item-opinions-list__auditor">
                Auditor: {displayValue(opinion.auditor)}
              </p>
              {opinion.opinion && (
                <p className="audit-item-opinions-list__text">{opinion.opinion}</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </AppDialog>
  );
}

export default ItemOpinionsDialog;
