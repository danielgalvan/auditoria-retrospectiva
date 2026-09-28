import { useEffect, useState } from "react";

import AppDialog from "../../dialog/AppDialog";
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
        {value || ""}
      </div>
    </div>
  );
}

function AccountProtocolDialog({ auditNumber, protocolNumber, accountNumber, onClose }) {
  const [protocol, setProtocol] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getAuditProtocol(auditNumber, protocolNumber, accountNumber)
      .then((result) => {
        if (active) setProtocol(result);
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
  }, [accountNumber, auditNumber, protocolNumber]);

  return (
    <AppDialog
      title={`Protocolo${protocolNumber ? ` nº ${protocolNumber}` : ""}`}
      className="audit-observations-dialog account-protocol-dialog"
      onClose={onClose}
      closeLabel="Fechar protocolo"
      footer={
        <button type="button" onClick={onClose}>
          Fechar
        </button>
      }
    >
      <div className="audit-observations-content">
        <section className="audit-observations-panel">
          <header className="audit-observations-panel-header">
            <h3>Dados do protocolo</h3>
          </header>
          <div className="account-protocol-content">
            {error && <p className="account-authorizations-error">{error}</p>}
            {isLoading && <p>Consultando protocolo...</p>}
            {!isLoading && !protocol && !error && <p>Nenhum protocolo encontrado.</p>}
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
                <ReadonlyText label="Observação" value={protocol.observation} />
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
                <ReadonlyText
                  label="Justificativa cancelamento"
                  value={protocol.cancellationJustification}
                />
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
    </AppDialog>
  );
}

export default AccountProtocolDialog;
