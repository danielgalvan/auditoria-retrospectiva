import { useMemo, useState } from "react";

import PreviousAttendancesCell from "./columns/PreviousAttendancesCell";
import AuditTableFooter from "./auditTableFooter/AuditTableFooter";
import "../shared/StandardButton.css";
import "./SecondConsultationResults.css";

function groupResults(audits) {
  const providers = new Map();
  for (const audit of audits) {
    const providerKey = audit.providerCode
      ? `code:${audit.providerCode}`
      : `unknown:${audit.nrSeqAnalise}`;
    if (!providers.has(providerKey)) {
      providers.set(providerKey, {
        key: providerKey,
        name: audit.provider || "Prestador não identificado",
        code: audit.providerCode,
        cooperators: new Map(),
      });
    }
    const provider = providers.get(providerKey);
    const accountCooperators = new Map(
      (audit.accountCooperators || []).map((account) => [String(account.accountNumber), account]),
    );
    for (const guide of audit.currentGuides || []) {
      for (const number of guide.accountNumbers || []) {
        const accountNumber = String(number);
        const account = accountCooperators.get(accountNumber);
        const identified = account?.cooperatorStatus === "identified" && account.cooperatorKey;
        const cooperatorKey = identified
          ? `identified:${account.cooperatorKey}`
          : `${account?.cooperatorStatus || "not_found"}:${audit.nrSeqAnalise}:${accountNumber}`;
        if (!provider.cooperators.has(cooperatorKey)) {
          provider.cooperators.set(cooperatorKey, {
            name: identified
              ? account.cooperatorName
              : account?.cooperatorStatus === "ambiguous"
                ? "Vínculo de cooperado ambíguo"
                : "Cooperado não identificado",
            guides: new Map(),
          });
        }
        const cooperator = provider.cooperators.get(cooperatorKey);
        const guideKey = `${audit.nrSeqAnalise}:${guide.guideSequence ?? guide.fallbackKey ?? accountNumber}`;
        if (!cooperator.guides.has(guideKey)) {
          cooperator.guides.set(guideKey, { audit, guide, accounts: new Set() });
        }
        cooperator.guides.get(guideKey).accounts.add(accountNumber);
      }
    }
  }
  return Array.from(providers.values());
}

function SecondConsultationResults({
  audits,
  onAuditOpen,
  initialPage = 1,
  initialItemsPerPage = 10,
}) {
  const providers = useMemo(() => groupResults(audits), [audits]);
  const [expanded, setExpanded] = useState(() => new Set());
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [itemsPerPage, setItemsPerPage] = useState(initialItemsPerPage);
  const page = Math.min(currentPage, Math.max(1, Math.ceil(providers.length / itemsPerPage)));
  const visibleProviders = providers.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  function toggleProvider(key) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  if (!providers.length)
    return <p className="second-results-empty">Nenhum resultado encontrado.</p>;

  return (
    <div className="second-results" aria-label="Resultados por prestador">
      {visibleProviders.map((provider) => (
        <section className="second-provider" key={provider.key}>
          <button
            type="button"
            className="second-provider-toggle"
            aria-expanded={expanded.has(provider.key)}
            onClick={() => toggleProvider(provider.key)}
          >
            <span aria-hidden="true">{expanded.has(provider.key) ? "▾" : "▸"}</span>
            <span>{provider.name}</span>
            {provider.code && <span className="second-provider-code">Código: {provider.code}</span>}
          </button>
          {expanded.has(provider.key) && (
            <div className="second-cooperators">
              {Array.from(provider.cooperators.entries()).map(([key, cooperator]) => (
                <section className="second-cooperator" key={key}>
                  <h4>Cooperado: {cooperator.name}</h4>
                  <div className="second-guides-scroll">
                    <table className="second-guides-table">
                      <thead>
                        <tr>
                          <th>Guia</th>
                          <th>Análise</th>
                          <th>Beneficiário</th>
                          <th>Atendimento</th>
                          <th>Autorização</th>
                          <th>Intervalo</th>
                          <th>Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from(cooperator.guides.entries()).map(([guideKey, entry]) => (
                          <GuideRow
                            key={guideKey}
                            {...entry}
                            onAuditOpen={onAuditOpen}
                            pagination={{ currentPage: page, itemsPerPage }}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      ))}
      <AuditTableFooter
        total={providers.length}
        currentPage={page}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        onItemsPerPageChange={(value) => {
          setItemsPerPage(value);
          setCurrentPage(1);
        }}
      />
    </div>
  );
}

function GuideRow({ audit, guide, accounts, onAuditOpen, pagination }) {
  const dates = [
    ...new Set(
      [...accounts].map((number) => audit.accountAttendanceDates?.[number]).filter(Boolean),
    ),
  ];
  const authorizations = [
    ...new Set(
      (audit.guideAuthorizations || [])
        .filter((item) => accounts.has(String(item.accountNumber)))
        .map((item) => item.authorization || "—"),
    ),
  ];
  const previousAttendances = (audit.previousAttendances || []).filter((item) =>
    accounts.has(String(item.currentAccountNumber)),
  );
  const beneficiaries = [
    ...new Set(
      (audit.accountCooperators || [])
        .filter((account) => accounts.has(String(account.accountNumber)))
        .map((account) => account.beneficiaryName)
        .filter(Boolean),
    ),
  ];
  const intervals = [...new Set(previousAttendances.map((item) => item.intervalDays))]
    .filter((days) => days != null)
    .sort((left, right) => left - right);
  return (
    <tr>
      <td>
        {guide.guideNumber ||
          (guide.guideSequence != null
            ? "Número da guia não informado"
            : `Guia não identificada · conta(s) ${[...accounts].join(", ")}`)}
      </td>
      <td>{audit.nrSeqAnalise}</td>
      <td>{beneficiaries.join(", ") || "—"}</td>
      <td>{dates.join(", ") || "—"}</td>
      <td>{authorizations.join(", ") || "—"}</td>
      <td>
        {intervals.length
          ? intervals.map((days) => `${days} ${days === 1 ? "dia" : "dias"}`).join(", ")
          : "—"}
        {previousAttendances.length > 0 && (
          <>
            {" · "}
            <PreviousAttendancesCell
              audit={{ ...audit, previousAttendances, attendanceIntervalDays: null }}
            />
          </>
        )}
      </td>
      <td>
        <button
          type="button"
          className="standard-action-button"
          onClick={() => onAuditOpen(audit, pagination, [...accounts])}
        >
          Auditar
        </button>
      </td>
    </tr>
  );
}

export default SecondConsultationResults;
