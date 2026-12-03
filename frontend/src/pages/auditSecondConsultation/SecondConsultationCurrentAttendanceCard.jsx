import { displayValue } from "../../utils/displayValue";
import SecondConsultationCidFields from "./SecondConsultationCidFields";
import SummaryItem from "./SecondConsultationSummaryItem";
import { uniqueValues } from "./secondConsultationAuditUtils";

function SecondConsultationCurrentAttendanceCard({
  audit,
  auditNumber,
  beneficiaryData,
  cidData,
  currentAccountSummaries,
  beneficiaryNames,
}) {
  const providerSpecialties = audit.providerSpecialties || [];
  return (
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
                beneficiaryData.beneficiary?.beneficiary || beneficiaryNames || audit.beneficiary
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
  );
}

function accountIssueTypeLabel(type) {
  if (type === "G") return "Glosa";
  if (type === "O") return "Ocorrência";
  if (type === "I") return "Inconsistência";
  return "Registro";
}

export default SecondConsultationCurrentAttendanceCard;
