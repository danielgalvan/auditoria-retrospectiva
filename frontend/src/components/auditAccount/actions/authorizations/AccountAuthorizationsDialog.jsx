import { useEffect, useState } from "react";

import AppDialog from "../../../dialog/AppDialog";
import { formatLocaleDateTime } from "../../../../utils/dateTime";
import { getAuditAuthorizations } from "../../../../services/audit/context/auditAuthorizationsService";
import "../AccountActionDialogs.css";
import "./AccountAuthorizationsDialog.css";

function formatDate(value) {
  return formatLocaleDateTime(value);
}

function AccountAuthorizationsDialog({ auditNumber, onClose }) {
  const [authorizations, setAuthorizations] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getAuditAuthorizations(auditNumber)
      .then((result) => {
        if (active) setAuthorizations(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [auditNumber]);

  return (
    <AppDialog
      title={`Autorizações — Auditoria nº ${auditNumber}`}
      className="audit-observations-dialog account-authorizations-dialog"
      onClose={onClose}
      closeLabel="Fechar autorizações"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <div className="audit-observations-content">
        <section className="audit-observations-panel">
          <header className="audit-observations-panel-header">
            <h3>Autorizações da análise</h3>
          </header>
          <div className="audit-observations-panel-content">
            {isLoading && <p>Consultando autorizações...</p>}
            {error && <p className="account-authorizations-error">{error}</p>}
            {!isLoading && !error && !authorizations.length && (
              <p>Nenhuma autorização encontrada para esta análise.</p>
            )}
            {!!authorizations.length && (
              <div className="account-authorizations-table-wrap">
                <table className="account-authorizations-table">
                  <thead>
                    <tr>
                      <th>Nº guia</th>
                      <th>Nº requisição</th>
                      <th>Solicitação</th>
                      <th>Autorização</th>
                      <th>Validade da senha</th>
                      <th>Biometria</th>
                      <th>Liminar</th>
                      <th>Lote de anexos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {authorizations.map((authorization, index) => (
                      <tr
                        key={`${authorization.guideNumber}-${authorization.requestNumber}-${index}`}
                      >
                        <td>{authorization.guideNumber}</td>
                        <td>{authorization.requestNumber || "—"}</td>
                        <td>{formatDate(authorization.requestedAt)}</td>
                        <td>{formatDate(authorization.authorizedAt)}</td>
                        <td>{formatDate(authorization.passwordExpiresAt)}</td>
                        <td>{authorization.biometrics || "—"}</td>
                        <td>{authorization.injunctionNumber || "—"}</td>
                        <td>{authorization.attachmentBatch || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppDialog>
  );
}

export default AccountAuthorizationsDialog;
