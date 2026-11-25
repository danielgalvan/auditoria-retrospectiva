import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import {
  getAuditAccountHistory,
  getAuditAccountOpinions,
} from "../../services/audit/observations/auditItemOpinionsService";
import { searchSecondConsultationAudits } from "../../services/audit/listing/auditSearchService";
import "../../components/shared/StandardButton.css";
import { formatDateTime } from "../../utils/dateTime";
import { displayValue } from "../../utils/displayValue";
import "./SecondConsultationAuditSheetPage.css";

function SecondConsultationAuditSheetPage() {
  const { auditNumber } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const navigationAuditCandidate = location.state?.audit;
  const navigationAudit =
    String(navigationAuditCandidate?.nrSeqAnalise) === String(auditNumber)
      ? navigationAuditCandidate
      : null;
  const [recoveredAudit, setRecoveredAudit] = useState(null);
  const [isRecoveringAudit, setIsRecoveringAudit] = useState(false);
  const [auditRecoveryFailureNumber, setAuditRecoveryFailureNumber] = useState(null);
  const auditRecoveryFailed = String(auditRecoveryFailureNumber) === String(auditNumber);
  const audit =
    navigationAudit ||
    (String(recoveredAudit?.nrSeqAnalise) === String(auditNumber) ? recoveredAudit : null);
  const requestedAccountNumbers = useMemo(() => {
    const stateAccountNumbers = location.state?.secondConsultationGuideAccountNumbers || [];
    const queryAccountNumbers = (searchParams.get("accounts") || "").split(",").filter(Boolean);
    return [
      ...new Set(
        (stateAccountNumbers.length ? stateAccountNumbers : queryAccountNumbers).map(String),
      ),
    ];
  }, [location.state?.secondConsultationGuideAccountNumbers, searchParams]);
  const accountNumbers = useMemo(() => {
    if (requestedAccountNumbers.length) return requestedAccountNumbers;
    return [
      ...new Set(
        (audit?.currentGuides || [])
          .flatMap((guide) => guide.accountNumbers || [])
          .map(String),
      ),
    ];
  }, [audit, requestedAccountNumbers]);
  const recoveryDateFrom = searchParams.get("date_from");
  const recoveryDateTo = searchParams.get("date_to");
  const recoveryProviderCode = searchParams.get("provider_code");
  const hasRecoveryFilters = Boolean(recoveryDateFrom && recoveryDateTo);
  const recordRequestKey = `${auditNumber}:${accountNumbers.join(",")}`;
  const [loadedRecords, setLoadedRecords] = useState(null);
  const recordState =
    loadedRecords?.requestKey === recordRequestKey
      ? loadedRecords
      : {
          status: audit && accountNumbers.length ? "loading" : "ready",
          history: [],
          opinions: [],
          errors: [],
        };

  const accountDetails = useMemo(() => {
    if (!audit) return [];
    const cooperators = new Map(
      (audit.accountCooperators || []).map((item) => [String(item.accountNumber), item]),
    );
    const authorizations = audit.guideAuthorizations || [];

    return accountNumbers.flatMap((accountNumber) => {
      const account = cooperators.get(accountNumber) || {};
      const accountAuthorizations = authorizations.filter(
        (item) => String(item.accountNumber) === accountNumber,
      );
      const rows = accountAuthorizations.length ? accountAuthorizations : [{}];
      return rows.map((authorization) => ({
        accountNumber,
        guideNumber:
          authorization.guideNumber ||
          audit.currentGuides?.find((guide) =>
            (guide.accountNumbers || []).map(String).includes(accountNumber),
          )?.guideNumber ||
          "",
        authorization: authorization.authorization || "",
        requestNumber: authorization.requestNumber || "",
        attendanceDate: audit.accountAttendanceDates?.[accountNumber] || "",
        beneficiary: account.beneficiaryName || audit.beneficiary || "",
        cooperator: getCooperatorDisplay(account),
      }));
    });
  }, [accountNumbers, audit]);

  const previousAttendances = useMemo(
    () =>
      (audit?.previousAttendances || []).filter((item) =>
        accountNumbers.includes(String(item.currentAccountNumber)),
      ),
    [accountNumbers, audit],
  );

  useEffect(() => {
    if (navigationAudit || audit || !hasRecoveryFilters) return undefined;

    let active = true;
    setIsRecoveringAudit(true);

    // A busca exata do Tasy seleciona "nenhuma data de referência"; recupere pelo
    // período original e localize a análise solicitada no resultado.
    searchSecondConsultationAudits({
      date_from: recoveryDateFrom,
      date_to: recoveryDateTo,
      provider_code: recoveryProviderCode || null,
      page_number: 1,
      page_size: null,
      page_only: false,
      sort_criteria: [],
    })
      .then((result) => {
        if (!active) return;
        const matchingAudit = (result.audits || []).find(
          (item) => String(item.nrSeqAnalise) === String(auditNumber),
        );
        if (matchingAudit) setRecoveredAudit(matchingAudit);
        else setAuditRecoveryFailureNumber(auditNumber);
      })
      .catch(() => {
        if (active) setAuditRecoveryFailureNumber(auditNumber);
      })
      .finally(() => {
        if (active) setIsRecoveringAudit(false);
      });

    return () => {
      active = false;
    };
  }, [
    auditNumber,
    hasRecoveryFilters,
    navigationAudit,
    audit,
    recoveryDateFrom,
    recoveryDateTo,
    recoveryProviderCode,
  ]);

  useEffect(() => {
    let active = true;

    if (!audit || !accountNumbers.length) return undefined;

    Promise.all(
      accountNumbers.map(async (accountNumber) => {
        const [historyResult, opinionsResult] = await Promise.allSettled([
          getAuditAccountHistory(auditNumber, accountNumber),
          getAuditAccountOpinions(auditNumber, accountNumber),
        ]);
        return { accountNumber, historyResult, opinionsResult };
      }),
    ).then((results) => {
      if (!active) return;
      const history = [];
      const opinions = [];
      const errors = [];

      results.forEach(({ accountNumber, historyResult, opinionsResult }) => {
        if (historyResult.status === "fulfilled") {
          history.push(
            ...(historyResult.value.history || []).map((item) => ({ ...item, accountNumber })),
          );
        } else {
          errors.push(`Não foi possível carregar os eventos da conta ${accountNumber}.`);
        }

        if (opinionsResult.status === "fulfilled") {
          opinions.push(
            ...(opinionsResult.value.opinions || []).map((item) => ({ ...item, accountNumber })),
          );
        } else {
          errors.push(`Não foi possível carregar as justificativas da conta ${accountNumber}.`);
        }
      });

      setLoadedRecords({
        requestKey: recordRequestKey,
        status: "ready",
        history,
        opinions,
        errors,
      });
    });

    return () => {
      active = false;
    };
  }, [accountNumbers, audit, auditNumber, recordRequestKey]);

  function handleBack() {
    navigate(location.state?.returnPath || "/auditorias/segunda-consulta");
  }

  function showDecisionInformation(decision, guideNumber) {
    window.alert(
      `A ação "${decision}" para a guia ${displayValue(guideNumber)} será implementada na fase 2. Nenhuma decisão foi registrada.`,
    );
  }

  if (!audit && (isRecoveringAudit || (hasRecoveryFilters && !auditRecoveryFailed))) {
    return (
      <div className="second-consultation-sheet">
        <button type="button" className="second-consultation-sheet__back" onClick={handleBack}>
          ← Voltar
        </button>
        <p role="status">Recarregando os dados da ficha...</p>
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="second-consultation-sheet">
        <button type="button" className="second-consultation-sheet__back" onClick={handleBack}>
          ← Voltar
        </button>
        <p role="alert">
          {auditRecoveryFailed
            ? "Não foi possível recuperar esta análise na pesquisa de Segunda Consulta. Volte à lista e abra a guia novamente."
            : "Os dados desta ficha não estão disponíveis. Volte à lista de Segunda Consulta e abra a guia novamente."}
        </p>
      </div>
    );
  }

  const renderedGuideActionKeys = new Set();

  return (
    <div className="second-consultation-sheet">
      <header className="second-consultation-sheet__header">
        <button type="button" className="second-consultation-sheet__back" onClick={handleBack}>
          ← Voltar
        </button>
        <div>
          <h1>Ficha de auditoria — Segunda Consulta</h1>
          <p>
            Auditoria nº <strong>{displayValue(auditNumber)}</strong>
            {audit.status ? <> · {audit.status}</> : null}
          </p>
        </div>
      </header>

      <section
        className="second-consultation-sheet__card"
        aria-labelledby="current-attendance-title"
      >
        <h2 id="current-attendance-title">Atendimento atual</h2>
        <dl className="second-consultation-sheet__summary">
          <SummaryItem label="Prestador" value={audit.provider} />
          <SummaryItem label="Código do prestador" value={audit.providerCode} />
          {accountDetails.length > 0 && (
            <SummaryItem label="Cooperado" value={uniqueValues(accountDetails, "cooperator")} />
          )}
        </dl>

        <div className="second-consultation-sheet__table-wrap">
          <table>
            <thead>
              <tr>
                <th>Conta</th>
                <th>Guia</th>
                <th>Autorização</th>
                <th>Requisição</th>
                <th>Atendimento</th>
                <th>Beneficiário</th>
                <th>Cooperado</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {accountDetails.map((row, index) => {
                const guideActionKey = row.guideNumber || `account:${row.accountNumber}`;
                const showGuideActions = !renderedGuideActionKeys.has(guideActionKey);
                renderedGuideActionKeys.add(guideActionKey);

                return (
                  <tr key={`${row.accountNumber}-${row.requestNumber}-${index}`}>
                    <td>{displayValue(row.accountNumber)}</td>
                    <td>{displayValue(row.guideNumber)}</td>
                    <td>{displayValue(row.authorization)}</td>
                    <td>{displayValue(row.requestNumber)}</td>
                    <td>{displayValue(row.attendanceDate)}</td>
                    <td>{displayValue(row.beneficiary)}</td>
                    <td>{displayValue(row.cooperator)}</td>
                    <td>
                      {showGuideActions && (
                        <div className="second-consultation-sheet__decision-actions">
                          <button
                            type="button"
                            className="standard-action-button"
                            onClick={() =>
                              showDecisionInformation("Reconsiderar", row.guideNumber)
                            }
                          >
                            Reconsiderar
                          </button>
                          <button
                            type="button"
                            className="standard-action-button"
                            onClick={() => showDecisionInformation("Revisar", row.guideNumber)}
                          >
                            Revisar
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section
        className="second-consultation-sheet__card"
        aria-labelledby="previous-attendances-title"
      >
        <h2 id="previous-attendances-title">Atendimentos anteriores</h2>
        {previousAttendances.length ? (
          <div className="second-consultation-sheet__table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Conta atual</th>
                  <th>Data atual</th>
                  <th>Conta anterior</th>
                  <th>Guia anterior</th>
                  <th>Data anterior</th>
                  <th>Intervalo</th>
                  <th>Análise anterior</th>
                </tr>
              </thead>
              <tbody>
                {previousAttendances.map((item, index) => (
                  <tr
                    key={`${item.currentAccountNumber}-${item.accountNumber}-${item.attendanceDateTime || item.attendanceDate}-${index}`}
                  >
                    <td>{displayValue(item.currentAccountNumber)}</td>
                    <td>
                      {displayValue(item.currentAttendanceDateTime || item.currentAttendanceDate)}
                    </td>
                    <td>{displayValue(item.accountNumber)}</td>
                    <td>{displayValue(item.guideNumber)}</td>
                    <td>{displayValue(item.attendanceDateTime || item.attendanceDate)}</td>
                    <td>{item.intervalDays == null ? "—" : `${item.intervalDays} dias`}</td>
                    <td>{displayValue(item.analysisNumber)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="second-consultation-sheet__empty">
            Nenhum atendimento anterior correspondente foi encontrado.
          </p>
        )}
      </section>

      <section className="second-consultation-sheet__card" aria-labelledby="audit-events-title">
        <h2 id="audit-events-title">Eventos da conta</h2>
        {recordState.status === "loading" ? (
          <p role="status">Carregando eventos...</p>
        ) : recordState.history.length ? (
          <ul className="second-consultation-sheet__opinions">
            {recordState.history.map((record, index) => (
              <li key={`${record.accountNumber}-${record.sequence || "evento"}-${index}`}>
                <header>
                  <strong>
                    Conta {record.accountNumber} · {displayValue(record.event)}
                  </strong>
                  <span>{formatDateTime(record.createdAt)}</span>
                </header>
                <p className="second-consultation-sheet__opinion-meta">
                  {displayValue(record.itemType)} · Grupo: {displayValue(record.group)} · Usuário:{" "}
                  {displayValue(record.username)}
                </p>
                {record.observation && <p>{record.observation}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="second-consultation-sheet__empty">
            Nenhum evento registrado para as contas desta guia.
          </p>
        )}
        {recordState.errors
          .filter((error) => error.startsWith("Eventos"))
          .map((error) => (
            <p className="second-consultation-sheet__error" role="alert" key={error}>
              {error}
            </p>
          ))}
      </section>

      <section
        className="second-consultation-sheet__card"
        aria-labelledby="audit-justifications-title"
      >
        <h2 id="audit-justifications-title">Justificativas registradas</h2>
        {recordState.status === "loading" ? (
          <p role="status">Carregando justificativas...</p>
        ) : recordState.opinions.length ? (
          <ul className="second-consultation-sheet__opinions">
            {recordState.opinions.map((record, index) => (
              <li key={`${record.accountNumber}-${record.createdAt || "registro"}-${index}`}>
                <header>
                  <strong>Conta {record.accountNumber}</strong>
                  <span>{formatDateTime(record.createdAt)}</span>
                </header>
                <p className="second-consultation-sheet__opinion-meta">
                  Grupo: {displayValue(record.group)} · Auditor: {displayValue(record.auditor)}
                </p>
                <p>{displayValue(record.opinion)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="second-consultation-sheet__empty">
            Nenhum parecer ou justificativa registrado para as contas desta guia.
          </p>
        )}
        {recordState.errors
          .filter((error) => error.startsWith("Justificativas"))
          .map((error) => (
            <p className="second-consultation-sheet__error" role="alert" key={error}>
              {error}
            </p>
          ))}
      </section>
    </div>
  );
}

function SummaryItem({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{displayValue(value)}</dd>
    </div>
  );
}

function uniqueValues(rows, key) {
  return [...new Set(rows.map((row) => row[key]).filter(Boolean))].join(", ");
}

function getCooperatorDisplay(account) {
  if (account.cooperatorStatus === "identified" && account.cooperatorName) {
    return account.cooperatorName;
  }
  if (account.cooperatorStatus === "ambiguous") return "Vínculo ambíguo";
  return "Não identificado";
}

export default SecondConsultationAuditSheetPage;
