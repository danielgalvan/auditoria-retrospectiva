import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

import AppDialog from "../../components/dialog/AppDialog";
import { getAuditAccountOpinions } from "../../services/audit/observations/auditItemOpinionsService";
import { getAccountCid } from "../../services/audit/account/accountCidService";
import { getBeneficiaryData } from "../../services/audit/account/beneficiaryDataService";
import { searchSecondConsultationAudits } from "../../services/audit/listing/auditSearchService";
import { AUDIT_LIST_REFRESH_STATE_KEY } from "../../services/audit/listing/auditSelectionService";
import "../../components/shared/StandardButton.css";
import SecondConsultationAuditContext from "./SecondConsultationAuditContext";
import SecondConsultationCurrentAttendanceCard from "./SecondConsultationCurrentAttendanceCard";
import SecondConsultationDecisionCard from "./SecondConsultationDecisionCard";
import { uniqueValues } from "./secondConsultationAuditUtils";
import { displayValue } from "../../utils/displayValue";
import useSecondConsultationDecision from "./useSecondConsultationDecision";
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

  const {
    decision,
    setDecision,
    complement,
    setComplement,
    decisionSaving,
    decisionDialog,
    setDecisionDialog,
    decisionLoadState,
    canEditDecision,
    handleSaveDecision,
  } = useSecondConsultationDecision({ audit, auditNumber, currentGuideSequence, handleBack });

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

        <SecondConsultationCurrentAttendanceCard
          audit={audit}
          auditNumber={auditNumber}
          beneficiaryData={beneficiaryData}
          cidData={cidData}
          currentAccountSummaries={currentAccountSummaries}
          beneficiaryNames={beneficiaryNames}
        />

        <div className="second-consultation-sheet__lower-grid">
          <SecondConsultationAuditContext
            previousAttendances={previousAttendances}
            recordState={recordState}
          />
          <SecondConsultationDecisionCard
            decision={decision}
            setDecision={setDecision}
            setDecisionDialog={setDecisionDialog}
            complement={complement}
            setComplement={setComplement}
            decisionSaving={decisionSaving}
            decisionLoadState={decisionLoadState}
            canEditDecision={canEditDecision}
            handleSaveDecision={handleSaveDecision}
          />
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

export default SecondConsultationAuditSheetPage;
