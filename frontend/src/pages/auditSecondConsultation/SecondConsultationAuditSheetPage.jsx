import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import AppDialog from "../../components/dialog/AppDialog";
import { getAuditAccountOpinions } from "../../services/audit/observations/auditItemOpinionsService";
import { getAccountCid } from "../../services/audit/account/accountCidService";
import { getBeneficiaryData } from "../../services/audit/account/beneficiaryDataService";
import {
  getSecondConsultationDecision,
  saveSecondConsultationDecision,
} from "../../services/audit/account/secondConsultationDecisionService";
import { searchSecondConsultationAudits } from "../../services/audit/listing/auditSearchService";
import { AUDIT_LIST_REFRESH_STATE_KEY } from "../../services/audit/listing/auditSelectionService";
import "../../components/shared/StandardButton.css";
import { formatDateTime } from "../../utils/dateTime";
import { displayValue } from "../../utils/displayValue";
import SecondConsultationCidFields from "./SecondConsultationCidFields";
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
        (audit?.currentGuides || []).flatMap((guide) => guide.accountNumbers || []).map(String),
      ),
    ];
  }, [audit, requestedAccountNumbers]);
  const currentGuideSequence = useMemo(() => {
    const selectedAccounts = new Set(accountNumbers);
    const guideSequences = [
      ...new Set(
        (audit?.currentGuides || [])
          .filter((item) =>
            (item.accountNumbers || []).some((number) => selectedAccounts.has(String(number))),
          )
          .map((item) => item.guideSequence)
          .filter((sequence) => sequence != null)
          .map(String),
      ),
    ];
    return guideSequences.length === 1 ? guideSequences[0] : null;
  }, [accountNumbers, audit]);
  const decisionRequestKey = `${auditNumber}:${currentGuideSequence ?? ""}`;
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
      }));
    });
  }, [accountNumbers, audit]);

  const clinicalRequestKey = `${auditNumber}:${accountNumbers.join(",")}:${audit?.nrIdTransacao || ""}`;
  const [loadedBeneficiaryData, setLoadedBeneficiaryData] = useState(null);
  const beneficiaryData =
    loadedBeneficiaryData?.requestKey === clinicalRequestKey
      ? loadedBeneficiaryData
      : {
          status: audit && accountNumbers.length && audit.nrIdTransacao ? "loading" : "ready",
          beneficiary: null,
        };
  const [loadedCidData, setLoadedCidData] = useState(null);
  const cidData =
    loadedCidData?.requestKey === clinicalRequestKey
      ? loadedCidData
      : {
          status: audit && accountNumbers.length && audit.nrIdTransacao ? "loading" : "ready",
          cids: [],
        };
  const [decision, setDecision] = useState("sem_acao");
  const [complement, setComplement] = useState("");
  const [loadedDecisionLoadState, setLoadedDecisionLoadState] = useState(null);
  const [decisionSaving, setDecisionSaving] = useState(false);
  const [decisionDialog, setDecisionDialog] = useState(null);

  const previousAttendances = useMemo(
    () =>
      (audit?.previousAttendances || []).filter((item) =>
        accountNumbers.includes(String(item.currentAccountNumber)),
      ),
    [accountNumbers, audit],
  );
  const decisionLoadState =
    loadedDecisionLoadState?.requestKey === decisionRequestKey
      ? loadedDecisionLoadState
      : {
          requestKey: decisionRequestKey,
          status: currentGuideSequence ? "loading" : "unavailable",
          error: "",
        };

  useEffect(() => {
    if (navigationAudit || audit || !hasRecoveryFilters) return undefined;

    let active = true;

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

    Promise.allSettled(
      accountNumbers.map((accountNumber) => getAuditAccountOpinions(auditNumber, accountNumber)),
    ).then((results) => {
      if (!active) return;
      const opinions = [];
      const errors = [];

      results.forEach((result, index) => {
        const accountNumber = accountNumbers[index];
        if (result.status === "fulfilled") {
          opinions.push(
            ...(result.value.opinions || []).map((item) => ({ ...item, accountNumber })),
          );
        } else {
          errors.push("Justificativas: não foi possível carregar a conta " + accountNumber + ".");
        }
      });

      setLoadedRecords({
        requestKey: recordRequestKey,
        status: "ready",
        opinions,
        errors,
      });
    });

    return () => {
      active = false;
    };
  }, [accountNumbers, audit, auditNumber, recordRequestKey]);

  useEffect(() => {
    let active = true;

    if (!audit || !accountNumbers.length || !audit.nrIdTransacao) return undefined;

    getBeneficiaryData(auditNumber, audit.nrIdTransacao)
      .catch(() => null)
      .then((beneficiary) => {
        if (!active) return;
        setLoadedBeneficiaryData({
          requestKey: clinicalRequestKey,
          status: "ready",
          beneficiary,
        });
      });

    Promise.all(
      accountNumbers.map(async (accountNumber) => {
        const result = await getAccountCid(auditNumber, audit.nrIdTransacao, accountNumber).catch(
          () => null,
        );
        return result ? { accountNumber, ...result } : { accountNumber, display: "" };
      }),
    ).then((cids) => {
      if (!active) return;
      setLoadedCidData({
        requestKey: clinicalRequestKey,
        status: "ready",
        cids,
      });
    });

    return () => {
      active = false;
    };
  }, [accountNumbers, audit, auditNumber, clinicalRequestKey]);

  useEffect(() => {
    if (!audit || !currentGuideSequence) return undefined;

    let active = true;
    getSecondConsultationDecision(auditNumber, currentGuideSequence)
      .then((savedDecision) => {
        if (!active) return;
        setDecision(savedDecision?.decision || "sem_acao");
        setComplement(savedDecision?.complement || "");
        setLoadedDecisionLoadState({
          requestKey: decisionRequestKey,
          status: "ready",
          error: "",
        });
      })
      .catch((error) => {
        if (!active) return;
        setLoadedDecisionLoadState({
          requestKey: decisionRequestKey,
          status: "error",
          error: error.message || "Não foi possível carregar a decisão salva.",
        });
      });

    return () => {
      active = false;
    };
  }, [auditNumber, currentGuideSequence, decisionRequestKey, audit]);

  function handleBack({ refreshSearch = false } = {}) {
    const returnPath = location.state?.returnPath || "/auditorias/segunda-consulta";
    if (refreshSearch) {
      navigate(returnPath, {
        replace: true,
        state: { [AUDIT_LIST_REFRESH_STATE_KEY]: true },
      });
      return;
    }
    navigate(returnPath);
  }

  async function handleSaveDecision() {
    if (!currentGuideSequence) {
      setDecisionDialog({
        title: "Guia não identificada",
        message: "Não foi possível identificar a guia para registrar a decisão.",
      });
      return;
    }
    if (
      decisionLoadState.requestKey !== decisionRequestKey ||
      decisionLoadState.status !== "ready"
    ) {
      setDecisionDialog({
        title: "Decisão ainda não carregada",
        message: "A decisão existente ainda não foi carregada. Tente novamente.",
      });
      return;
    }

    setDecisionSaving(true);
    setDecisionDialog(null);
    try {
      await saveSecondConsultationDecision(auditNumber, currentGuideSequence, decision, complement);
      handleBack({ refreshSearch: true });
    } catch (error) {
      const message = error.message || "Não foi possível salvar a decisão.";
      const decisionWasApplied = message.startsWith("A decisão foi aplicada aos itens");
      setDecisionDialog({
        title: decisionWasApplied
          ? "Decisão aplicada, grupo não finalizado"
          : message.toLocaleLowerCase("pt-BR").includes("motivo padrão")
            ? "Motivo padrão não configurado"
            : "Não foi possível salvar a decisão",
        message,
      });
    } finally {
      setDecisionSaving(false);
    }
  }

  if (!audit && hasRecoveryFilters && !auditRecoveryFailed) {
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

  const uniqueAccountDetails = [
    ...new Map(
      accountDetails.map((row) => [
        `${row.accountNumber}:${row.requestNumber}:${row.authorization}`,
        row,
      ]),
    ).values(),
  ];
  const currentAccountSummaries = [
    ...new Set(uniqueAccountDetails.map((row) => row.accountNumber)),
  ].map((accountNumber) => {
    const accountRows = uniqueAccountDetails.filter((row) => row.accountNumber === accountNumber);
    return {
      ...accountRows[0],
      authorizations: [
        ...new Set(accountRows.map((row) => row.authorization).filter(Boolean)),
      ].join("; "),
      requestNumbers: [
        ...new Set(accountRows.map((row) => row.requestNumber).filter(Boolean)),
      ].join("; "),
      accountInconsistencies: (audit.currentAccountInconsistencies || []).filter(
        (entry) => String(entry.accountNumber) === accountNumber,
      ),
    };
  });
  const beneficiaryNames = uniqueValues(uniqueAccountDetails, "beneficiary");
  const providerSpecialties = audit.providerSpecialties || [];
  const canEditDecision =
    decisionLoadState.status === "ready" && decisionLoadState.requestKey === decisionRequestKey;

  return (
    <>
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
          className="second-consultation-sheet__card second-consultation-sheet__card--attendance"
          aria-labelledby="current-attendance-title"
        >
          <h2 id="current-attendance-title">Atendimento atual</h2>
          {(beneficiaryData.status === "loading" || cidData.status === "loading") && (
            <p role="status">Carregando dados do atendimento...</p>
          )}
          <div className="second-consultation-sheet__current-summary">
            <section
              className="second-consultation-sheet__account-detail"
              aria-label="Dados do cooperado"
            >
              <h3>Dados do cooperado</h3>
              <dl className="second-consultation-sheet__summary">
                <SummaryItem label="Código do cooperado" value={audit.providerCode} />
                <SummaryItem label="Cooperado" value={audit.provider} />
                <div className="second-consultation-sheet__specialty-summary">
                  <dt>Especialidades vigentes</dt>
                  <dd>
                    {providerSpecialties.length ? (
                      <span className="second-consultation-sheet__specialty-list">
                        {providerSpecialties.map((specialty) => (
                          <span
                            key={specialty.code || specialty.description}
                            className={
                              specialty.isPrimary
                                ? "second-consultation-sheet__specialty-chip second-consultation-sheet__specialty-chip--primary"
                                : "second-consultation-sheet__specialty-chip"
                            }
                          >
                            {specialty.description}
                            {specialty.isPrimary && (
                              <span className="second-consultation-sheet__specialty-primary-label">
                                Principal
                              </span>
                            )}
                          </span>
                        ))}
                      </span>
                    ) : (
                      "Não cadastradas"
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            <div
              className="second-consultation-sheet__current-accounts"
              aria-label="Guias do atendimento"
            >
              {currentAccountSummaries.map((row) => (
                <section
                  className="second-consultation-sheet__account-detail"
                  key={row.accountNumber}
                  aria-label={
                    "Guia " +
                    displayValue(row.guideNumber) +
                    ", conta " +
                    displayValue(row.accountNumber)
                  }
                >
                  <h3>Guia {displayValue(row.guideNumber)}</h3>
                  <dl className="second-consultation-sheet__field-grid">
                    <SummaryItem label="Conta" value={row.accountNumber} />
                    <SummaryItem label="Autorização" value={row.authorizations} />
                    <SummaryItem label="Requisição" value={row.requestNumbers} />
                  </dl>
                  {row.accountInconsistencies.length > 0 && (
                    <div className="second-consultation-sheet__account-issues">
                      <h4>Glosas e ocorrências da conta</h4>
                      <ul>
                        {row.accountInconsistencies.map((entry, index) => (
                          <li key={`${entry.type}-${entry.code}-${entry.ruleNumber}-${index}`}>
                            <strong>
                              {accountIssueTypeLabel(entry.type)} {displayValue(entry.code)}
                            </strong>
                            {entry.description ? ` — ${entry.description}` : ""}
                            {entry.observation && <small>{entry.observation}</small>}
                            {entry.ruleNumber && <small>Regra: {entry.ruleNumber}</small>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              ))}
            </div>
          </div>
          <div className="second-consultation-sheet__beneficiary-cid-grid">
            <section
              className="second-consultation-sheet__account-detail second-consultation-sheet__beneficiary-detail"
              aria-label="Dados do beneficiário"
            >
              <h3>Beneficiário</h3>
              <dl className="second-consultation-sheet__summary">
                <SummaryItem
                  label="Nome"
                  value={
                    beneficiaryData.beneficiary?.beneficiary ||
                    beneficiaryNames ||
                    audit.beneficiary
                  }
                />
                <SummaryItem
                  label="Data do atendimento"
                  value={uniqueValues(currentAccountSummaries, "attendanceDate")}
                />
                <SummaryItem
                  label="Nº carteirinha"
                  value={beneficiaryData.beneficiary?.cardNumber || audit.cardNumber}
                />
                <SummaryItem label="Idade" value={beneficiaryData.beneficiary?.age} />
              </dl>
            </section>
            <SecondConsultationCidFields
              auditNumber={auditNumber}
              accountCids={cidData.cids}
              isLoading={cidData.status === "loading"}
            />
          </div>
        </section>

        <div className="second-consultation-sheet__lower-grid">
          <section
            className="second-consultation-sheet__card"
            aria-labelledby="previous-attendances-title"
          >
            <h2 id="previous-attendances-title">Dados das consultas anteriores</h2>
            {previousAttendances.length ? (
              <ul className="second-consultation-sheet__previous-list">
                {previousAttendances.map((item, index) => {
                  const previousProcedures = item.procedures || [];
                  const cid = [item.cidCode, item.cidDescription].filter(Boolean).join(" - ");
                  const summaryDetails = [
                    { label: "Guia", value: item.guideNumber },
                    { label: "Conta", value: item.accountNumber },
                    { label: "Análise", value: item.analysisNumber },
                    { label: "Protocolo", value: item.protocolNumber },
                    { label: "Médico executor", value: item.executorName },
                    { label: "CID", value: cid || "—" },
                    {
                      label: "Data",
                      value: item.attendanceDateTime || item.attendanceDate,
                    },
                    { label: "Guia do prestador", value: item.providerGuideCode },
                    {
                      label: "Guia TISS do prestador",
                      value: item.providerTissGuideNumber,
                    },
                    {
                      label: "Guia TISS da operadora",
                      value: item.operatorTissGuideNumber,
                    },
                  ];

                  return (
                    <li
                      className="second-consultation-sheet__previous-item"
                      key={
                        String(item.currentAccountNumber) +
                        ":" +
                        String(item.accountNumber) +
                        ":" +
                        index
                      }
                    >
                      <dl className="second-consultation-sheet__previous-summary">
                        {summaryDetails.map((detail) => (
                          <SummaryItem
                            key={detail.label}
                            label={detail.label}
                            value={detail.value}
                          />
                        ))}
                      </dl>
                      <table
                        className="second-consultation-sheet__previous-procedures"
                        aria-label={`Procedimentos da guia ${displayValue(item.guideNumber)}`}
                      >
                        <thead>
                          <tr>
                            <th>Evento</th>
                            <th>Valor liberado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previousProcedures.length ? (
                            previousProcedures.map((procedure, procedureIndex) => (
                              <tr key={`${procedure.code || "procedimento"}-${procedureIndex}`}>
                                <td>
                                  <strong>{displayValue(procedure.code)}</strong>
                                  {procedure.description ? ` — ${procedure.description}` : ""}
                                </td>
                                <td>
                                  {procedure.releasedAmount == null
                                    ? "—"
                                    : formatCurrency(procedure.releasedAmount)}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td>—</td>
                              <td>—</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="second-consultation-sheet__empty">
                Nenhum atendimento anterior correspondente foi encontrado.
              </p>
            )}
          </section>

          <section className="second-consultation-sheet__card" aria-labelledby="audit-events-title">
            <h2 id="audit-events-title">Eventos</h2>
            <dl className="second-consultation-sheet__event-summary">
              <div>
                <dt>Solicitados</dt>
                <dd>—</dd>
              </div>
              <div>
                <dt>Realizados</dt>
                <dd>—</dd>
              </div>
            </dl>
          </section>

          <section
            className="second-consultation-sheet__card"
            aria-labelledby="audit-justifications-title"
          >
            <h2 id="audit-justifications-title">Justificativa da 2ª consulta</h2>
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

          <section className="second-consultation-sheet__card" aria-labelledby="decision-title">
            <h2 id="decision-title">Decisão da auditoria</h2>
            <div
              className="second-consultation-sheet__decision-options"
              role="group"
              aria-label="Selecione uma decisão"
            >
              <button
                type="button"
                className={
                  decision === "sem_acao"
                    ? "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--no-action is-selected"
                    : "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--no-action"
                }
                aria-pressed={decision === "sem_acao"}
                onClick={() => {
                  setDecision("sem_acao");
                  setDecisionDialog(null);
                }}
                disabled={!canEditDecision || decisionSaving}
              >
                <strong>Sem ação</strong>
              </button>
              <button
                type="button"
                className={
                  decision === "glosar"
                    ? "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--gloss is-selected"
                    : "second-consultation-sheet__decision-choice second-consultation-sheet__decision-choice--gloss"
                }
                aria-pressed={decision === "glosar"}
                onClick={() => {
                  setDecision("glosar");
                  setDecisionDialog(null);
                }}
                disabled={!canEditDecision || decisionSaving}
              >
                <strong>Glosar</strong>
              </button>
              <button
                type="button"
                className={
                  decision === "liberar"
                    ? "second-consultation-sheet__decision-choice is-selected"
                    : "second-consultation-sheet__decision-choice"
                }
                aria-pressed={decision === "liberar"}
                onClick={() => {
                  setDecision("liberar");
                  setDecisionDialog(null);
                }}
                disabled={!canEditDecision || decisionSaving}
              >
                <strong>Liberar</strong>
              </button>
            </div>
            {decisionLoadState.status === "loading" && (
              <p role="status">Carregando decisão salva...</p>
            )}
            {decisionLoadState.status === "unavailable" && (
              <p className="second-consultation-sheet__decision-error" role="alert">
                Não foi possível identificar a guia para carregar a decisão.
              </p>
            )}
            {decisionLoadState.status === "error" && (
              <p className="second-consultation-sheet__decision-error" role="alert">
                {decisionLoadState.error}
              </p>
            )}
            <label
              className="second-consultation-sheet__complement-label"
              htmlFor="second-consultation-complement"
            >
              Complemento
            </label>
            <textarea
              id="second-consultation-complement"
              rows="2"
              value={complement}
              onChange={(event) => setComplement(event.target.value)}
              disabled={!canEditDecision || decisionSaving}
              maxLength={4000}
            />
            <div className="second-consultation-sheet__footer-actions">
              <button
                type="button"
                className="standard-action-button standard-action-button--primary"
                onClick={handleSaveDecision}
                disabled={!canEditDecision || decisionSaving}
              >
                {decisionSaving ? "Salvando..." : "Salvar e Sair"}
              </button>
            </div>
          </section>
        </div>
      </div>
      {decisionDialog && (
        <AppDialog
          title={decisionDialog.title}
          dialogRole="alertdialog"
          onClose={() => setDecisionDialog(null)}
          footer={
            <button type="button" onClick={() => setDecisionDialog(null)}>
              Entendi
            </button>
          }
        >
          <p className="second-consultation-sheet__decision-dialog-message">
            {decisionDialog.message}
          </p>
        </AppDialog>
      )}
    </>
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

function formatCurrency(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return displayValue(value);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(amount);
}

function uniqueValues(rows, key) {
  return [...new Set(rows.map((row) => row[key]).filter(Boolean))].join(", ");
}

function accountIssueTypeLabel(type) {
  if (type === "G") return "Glosa";
  if (type === "O") return "Ocorrência";
  if (type === "I") return "Inconsistência";
  return "Registro";
}

export default SecondConsultationAuditSheetPage;
