import { useEffect, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import {
  getAuditAccountOpinions,
  getAuditItemOpinions,
} from "../../../services/audit/observations/auditItemOpinionsService";
import { formatDateTime } from "../../../utils/dateTime";
import "./ItemOpinionsDialog.css";

function ItemOpinionsDialog({ auditNumber, item, accountNumber, scope = "item", onClose }) {
  const [opinions, setOpinions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError("");

    const opinionsRequest =
      scope === "account"
        ? getAuditAccountOpinions(auditNumber, accountNumber)
        : getAuditItemOpinions(auditNumber, item);

    opinionsRequest
      .then((response) => {
        if (isCurrent) setOpinions(response.opinions || []);
      })
      .catch((loadError) => {
        if (isCurrent)
          setError(loadError.message || "Não foi possível carregar os pareceres do item.");
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [accountNumber, auditNumber, item, scope]);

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
                <strong>{opinion.group || "Grupo não informado"}</strong>
                <time>{formatDateTime(opinion.createdAt)}</time>
              </header>
              <p className="audit-item-opinions-list__auditor">
                Auditor: {opinion.auditor || "Não informado"}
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
