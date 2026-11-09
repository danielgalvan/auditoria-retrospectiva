import { useEffect, useState } from "react";

import AppDialog from "../../../dialog/AppDialog";
import { displayValue } from "../../../../utils/displayValue";
import {
  getAuditProtocol,
  getAuditProtocols,
} from "../../../../services/audit/context/auditProtocolService";
import "../AccountActionDialogs.css";
import "./AccountProtocolDialog.css";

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
        <select value={value ?? ""} disabled>
          <option>{displayValue(value)}</option>
        </select>
      ) : (
        <input value={displayValue(value)} readOnly />
      )}
    </label>
  );
}

function ReadonlyText({ label, value }) {
  return (
    <div className="account-protocol-text">
      <span>{label}</span>
      <div
        className="account-protocol-readonly-text"
        role="textbox"
        aria-readonly="true"
        aria-label={label}
      >
        {displayValue(value)}
      </div>
    </div>
  );
}

function AccountProtocolDialog({ auditNumber, accountNumber, onClose, standalone = false }) {
  const [protocols, setProtocols] = useState([]);
  const [selectedProtocolNumber, setSelectedProtocolNumber] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const request = accountNumber
      ? getAuditProtocol(auditNumber, null, accountNumber).then((protocol) => [protocol])
      : getAuditProtocols(auditNumber);

    request
      .then((result) => {
        if (active) {
          setProtocols(result);
          setSelectedProtocolNumber(result[0]?.protocolNumber ?? null);
        }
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
  }, [accountNumber, auditNumber]);

  const selectedProtocol =
    protocols.find((protocol) => protocol.protocolNumber === selectedProtocolNumber) ??
    protocols[0] ??
    null;
  const title = accountNumber
    ? "Protocolo da conta " + (accountNumber || "") + " — Auditoria nº " + auditNumber
    : "Protocolos da auditoria nº " + auditNumber;

  return (
    <AppDialog
      title={title}
      className={`audit-observations-dialog account-protocol-dialog${standalone ? " account-protocol-standalone-dialog" : ""}`}
      backdropClassName={standalone ? "account-protocol-standalone-backdrop" : ""}
      onClose={onClose}
      showCloseButton={!standalone}
      closeLabel="Fechar protocolos"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <div
        className={`audit-observations-content${standalone ? " account-protocol-standalone-content" : ""}`}
      >
        <div className="account-protocol-browser">
          {isLoading && <p>Consultando protocolos...</p>}
          {error && <p className="account-authorizations-error">{error}</p>}
          {!isLoading && !error && !protocols.length && (
            <p>
              {accountNumber
                ? `Nenhum protocolo encontrado para a conta ${accountNumber}.`
                : "Nenhum protocolo encontrado para esta análise."}
            </p>
          )}
          {!isLoading && !error && !!protocols.length && (
            <div
              className={`account-protocol-master-detail${accountNumber ? " is-single-protocol" : ""}`}
            >
              {!accountNumber && (
                <nav className="account-protocol-list" aria-label="Protocolos da análise">
                  <h3>Protocolos ({protocols.length})</h3>
                  <div className="account-protocol-list-items">
                    {protocols.map((protocol) => {
                      const isSelected =
                        protocol.protocolNumber === selectedProtocol?.protocolNumber;
                      return (
                        <button
                          key={protocol.protocolNumber}
                          type="button"
                          className={`account-protocol-list-item${isSelected ? " is-selected" : ""}`}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedProtocolNumber(protocol.protocolNumber)}
                        >
                          <strong>Protocolo nº {protocol.protocolNumber}</strong>
                          <span>{displayValue(protocol.provider)}</span>
                          <small>
                            {displayValue(protocol.protocolAt || protocol.receivedAt)}
                            {protocol.status ? ` · ${protocol.status}` : ""}
                          </small>
                          {protocol.accountCount !== undefined && (
                            <small>
                              {protocol.accountCount}{" "}
                              {protocol.accountCount === 1 ? "conta" : "contas"}
                            </small>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </nav>
              )}

              <section className="account-protocol-detail" aria-label="Detalhes do protocolo">
                <header className="audit-observations-panel-header">
                  <h3>Detalhes do protocolo nº {selectedProtocol.protocolNumber}</h3>
                  <span>{displayValue(selectedProtocol.provider)}</span>
                </header>
                <div className="account-protocol-content">
                  <div className="account-protocol-fields">
                    {fields.map(([label, key, select]) => (
                      <ReadonlyField
                        key={key}
                        label={label}
                        value={selectedProtocol[key]}
                        select={select === "select"}
                      />
                    ))}
                  </div>
                  <label className="account-protocol-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedProtocol.physicalGuide)}
                      readOnly
                    />{" "}
                    Guia física apresentada
                  </label>
                  <ReadonlyText label="Observação" value={selectedProtocol.observation} />
                  <label className="account-protocol-checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedProtocol.publishObservation)}
                      readOnly
                    />{" "}
                    Disponibilizar observação no demonstrativo de análise TISS
                  </label>
                  <div className="account-protocol-fields account-protocol-cancellation-fields">
                    {cancellationFields.map(([label, key, select]) => (
                      <ReadonlyField
                        key={key}
                        label={label}
                        value={selectedProtocol[key]}
                        select={select === "select"}
                      />
                    ))}
                  </div>
                  <ReadonlyText
                    label="Justificativa cancelamento"
                    value={selectedProtocol.cancellationJustification}
                  />
                  <div className="account-protocol-fields account-protocol-provider-fields">
                    {providerFields.map(([label, key, select]) => (
                      <ReadonlyField
                        key={key}
                        label={label}
                        value={selectedProtocol[key]}
                        select={select === "select"}
                      />
                    ))}
                  </div>
                  <h4>Valores</h4>
                  <div className="account-protocol-values">
                    <ReadonlyField
                      label="Valor apresentado"
                      value={selectedProtocol.presentedValue}
                    />
                    <ReadonlyField label="Valor liberado" value={selectedProtocol.releasedValue} />
                    <ReadonlyField label="Valor glosado" value={selectedProtocol.discountedValue} />
                    <ReadonlyField
                      label="Valor coparticipação"
                      value={selectedProtocol.coparticipationValue}
                    />
                    <ReadonlyField label="Valor pendente" value={selectedProtocol.pendingValue} />
                    <ReadonlyField
                      label="Valor beneficiário"
                      value={selectedProtocol.beneficiaryValue}
                    />
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </AppDialog>
  );
}

export default AccountProtocolDialog;
