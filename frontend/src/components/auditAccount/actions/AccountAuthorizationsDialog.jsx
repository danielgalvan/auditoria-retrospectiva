import { useEffect, useState } from "react";

import { getAuditAuthorizations } from "../../../services/auditAuthorizationsService";

function formatDate(value) {
  return value ? new Date(value).toLocaleString("pt-BR") : "—";
}

function AccountAuthorizationsDialog({ auditNumber, guideNumber, accountNumber, onClose }) {
  const [authorizations, setAuthorizations] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getAuditAuthorizations(auditNumber, guideNumber, accountNumber)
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
  }, [accountNumber, auditNumber, guideNumber]);

  return (
    <div className="audit-observations-backdrop" role="presentation">
      <section
        className="audit-observations-dialog account-authorizations-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Autorizações"
      >
        <header>
          <h2>Autorizações{guideNumber ? ` — Guia nº ${guideNumber}` : ""}</h2>
          <button type="button" aria-label="Fechar autorizações" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="audit-observations-content">
          <section className="audit-observations-panel">
            <header className="audit-observations-panel-header">
              <h3>Autorizações da guia</h3>
            </header>
            <div className="audit-observations-panel-content">
              {isLoading && <p>Consultando autorizações...</p>}
              {error && <p className="account-authorizations-error">{error}</p>}
              {!isLoading && !error && !authorizations.length && (
                <p>Nenhuma autorização encontrada para esta guia.</p>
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
                      {authorizations.map((authorization) => (
                        <tr key={authorization.guideNumber}>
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
        <footer>
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </section>
    </div>
  );
}

export default AccountAuthorizationsDialog;
