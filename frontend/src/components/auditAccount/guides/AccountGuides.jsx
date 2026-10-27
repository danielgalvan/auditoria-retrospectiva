import { useMemo, useState } from "react";
import AccountFooter from "../footer/AccountFooter";
import {
  BILLING_ITEM_ANALYSIS_STATUS,
  getBillingItemAnalysisStatus,
} from "../../auditDetail/billingItems/table/status/billingItemAnalysisStatus";
import StatusLegend from "../../shared/StatusLegend/StatusLegend";
import "./AccountGuides.css";

const ADVANCE_GUIDE_STATUS = {
  1: { color: "#7bcc00", label: "Autorizada" },
  2: { color: "#f2be00", label: "Em análise" },
  3: { color: "#e63535", label: "Negada" },
};

function AccountGuides({ auditNumber, items, advanceGuides = [] }) {
  const [selectedGuide, setSelectedGuide] = useState(null);
  const guides = useMemo(() => {
    const guidesByNumber = new Map();
    items
      .filter((item) => item.guideNumber || item.guideSequence)
      .forEach((item) => {
        const accountNumber = item.number || "Não informada";
        const guideNumber = item.guideNumber || item.guideSequence;
        const guideKey = `${accountNumber}\u0000${item.guideSequence || guideNumber}`;
        if (!guidesByNumber.has(guideKey)) {
          guidesByNumber.set(guideKey, {
            key: guideKey,
            accountNumber,
            number: guideNumber,
            provider: item.provider || "—",
            issuedDate: item.issuedDate || "—",
            status: getBillingItemAnalysisStatus(item.status),
            isAdvanceAudit: false,
          });
        }
      });
    advanceGuides.forEach((guide) => {
      const number = guide.guideNumber || guide.sequence || "—";
      const statusCode = String(guide.status ?? "").trim();
      guidesByNumber.set(`advance:${guide.sequence || number}`, {
        key: `advance:${guide.sequence || number}`,
        accountNumber: "—",
        number,
        provider: guide.provider || "—",
        issuedDate: formatAdvanceGuideDate(guide.requestedAt),
        status: ADVANCE_GUIDE_STATUS[statusCode] || {
          color: "#a4a4a4",
          label: `Status Tasy: ${statusCode || "não informado"}`,
        },
        isAdvanceAudit: true,
      });
    });
    return [...guidesByNumber.values()];
  }, [advanceGuides, items]);

  return (
    <section
      className="account-guides"
      aria-label={`Guias da análise nº ${auditNumber}`}
      onClick={() => setSelectedGuide(null)}
    >
      <div className="account-guides-header">
        <h2>Guias da análise nº {auditNumber}</h2>
        <StatusLegend statuses={BILLING_ITEM_ANALYSIS_STATUS} />
      </div>
      <div className="account-guides-table-wrap account-item-table-scroll">
        <table className="account-guides-table">
          <thead>
            <tr>
              <th aria-label="Status" title="Status" className="guide-status-column" />
              <th>Conta</th>
              <th>Guia</th>
              <th>Prestador</th>
              <th>Data</th>
            </tr>
          </thead>
          <tbody>
            {guides.map((guide) => (
              <tr
                key={guide.key}
                className={[
                  selectedGuide === guide.key ? "is-selected" : "",
                  guide.isAdvanceAudit ? "is-advance-audit" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={(event) => {
                  event.stopPropagation();
                  setSelectedGuide(guide.key);
                }}
              >
                <td className="guide-status-column">
                  {guide.status && (
                    <span
                      className="guide-analysis-status"
                      style={{ "--guide-status-color": guide.status.color }}
                      title={guide.status.label}
                      aria-label={guide.status.label}
                    />
                  )}
                </td>
                <td>{guide.accountNumber}</td>
                <td>
                  <span className="guide-number-cell">
                    <span className="guide-number">{guide.number}</span>
                    {guide.isAdvanceAudit && (
                      <span className="guide-advance-audit-badge">Auditoria antecipada</span>
                    )}
                  </span>
                </td>
                <td title={guide.isAdvanceAudit ? "Prestador solicitante" : "Prestador"}>
                  {guide.provider}
                </td>
                <td title={guide.isAdvanceAudit ? "Data da solicitação" : "Data de emissão"}>
                  {guide.issuedDate}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AccountFooter items={guides} showValues={false} />
    </section>
  );
}

function formatAdvanceGuideDate(value) {
  if (!value) return "—";
  const datePart = String(value).slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return String(value);
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export default AccountGuides;
