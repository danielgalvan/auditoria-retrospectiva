import { useEffect, useState } from "react";

import { getAuditProtocol } from "../../../services/auditProtocolService";

const fields = [
  ["Protocolo", "protocolNumber"],
  ["Data recebimento", "receivedAt"],
  ["Data protocolo", "protocolAt"],
  ["Lote prestador", "providerProtocolNumber"],
  ["Mês competência", "competenceMonth"],
  ["Prestador", "provider"],
  ["Classificação do prestador", "providerClassification"],
  ["Tipo guia", "guideType"],
  ["Cooperativa", "cooperative"],
  ["Tipo apresentação", "presentationType"],
  ["Quantidade máxima de contas", "maximumQuantity"],
  ["Valor total prestador", "providerTotalValue"],
  ["Lote de análise", "analysisBatch"],
  ["Versão TISS", "tissVersion"],
];

const cancellationFields = [
  ["Origem protocolo", "protocolOrigin"],
  ["Status", "status"],
  ["Motivo cancelamento", "cancellationReason"],
];

const providerFields = [
  ["UF prestador", "providerUf"],
  ["Tipo prestador", "providerType"],
];

function ReadonlyField({ label, value, select }) {
  return (
    <label className="account-protocol-field">
      <span>{label}</span>
      {select ? (
        <select value={value || ""} disabled>
          <option>{value || "—"}</option>
        </select>
      ) : (
        <input value={value || ""} readOnly />
      )}
    </label>
  );
}

function AccountProtocolDialog({ auditNumber, protocolNumber, accountNumber, onClose }) {
  const [protocol, setProtocol] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAuditProtocol(auditNumber, protocolNumber, accountNumber)
      .then((result) => {
        if (active) setProtocol(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [accountNumber, auditNumber, protocolNumber]);

  return (
    <div className="audit-observations-backdrop" role="presentation">
      <section
        className="audit-observations-dialog account-protocol-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Protocolo"
      >
        <header>
          <h2>Protocolo{protocolNumber ? ` nº ${protocolNumber}` : ""}</h2>
          <button type="button" aria-label="Fechar protocolo" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="audit-observations-content">
          <section className="audit-observations-panel">
            <header className="audit-observations-panel-header">
              <h3>Dados do protocolo</h3>
            </header>
            <div className="account-protocol-content">
              {error && <p className="account-authorizations-error">{error}</p>}
              {!protocol && !error && <p>Consultando protocolo...</p>}
              {protocol && (
                <>
                  <div className="account-protocol-fields">
                    {fields.map(([label, key, select]) => (
                      <ReadonlyField
                        key={key}
                        label={label}
                        value={protocol[key]}
                        select={select === "select"}
                      />
                    ))}
                  </div>
                  <label className="account-protocol-checkbox">
                    <input type="checkbox" checked={protocol.physicalGuide} readOnly /> Guia física
                    apresentada
                  </label>
                  <label className="account-protocol-text">
                    <span>Observação</span>
                    <textarea value={protocol.observation} readOnly />
                  </label>
                  <label className="account-protocol-checkbox">
                    <input type="checkbox" checked={protocol.publishObservation} readOnly />{" "}
                    Disponibilizar observação no demonstrativo de análise TISS
                  </label>
                  <div className="account-protocol-fields account-protocol-cancellation-fields">
                    {cancellationFields.map(([label, key, select]) => (
                      <ReadonlyField
                        key={key}
                        label={label}
                        value={protocol[key]}
                        select={select === "select"}
                      />
                    ))}
                  </div>
                  <label className="account-protocol-text">
                    <span>Justificativa cancelamento</span>
                    <textarea value={protocol.cancellationJustification} readOnly />
                  </label>
                  <div className="account-protocol-fields account-protocol-provider-fields">
                    {providerFields.map(([label, key, select]) => (
                      <ReadonlyField
                        key={key}
                        label={label}
                        value={protocol[key]}
                        select={select === "select"}
                      />
                    ))}
                  </div>
                  <h4>Valores</h4>
                  <div className="account-protocol-values">
                    <ReadonlyField label="Valor apresentado" value={protocol.presentedValue} />
                    <ReadonlyField label="Valor liberado" value={protocol.releasedValue} />
                    <ReadonlyField label="Valor glosado" value={protocol.discountedValue} />
                    <ReadonlyField
                      label="Valor coparticipação"
                      value={protocol.coparticipationValue}
                    />
                    <ReadonlyField label="Valor pendente" value={protocol.pendingValue} />
                    <ReadonlyField label="Valor beneficiário" value={protocol.beneficiaryValue} />
                  </div>
                </>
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

export default AccountProtocolDialog;
