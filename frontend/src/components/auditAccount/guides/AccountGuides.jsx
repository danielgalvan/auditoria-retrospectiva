import { useMemo, useState } from "react";
import AccountFooter from "../footer/AccountFooter";
import {
  BILLING_ITEM_ANALYSIS_STATUS,
  getBillingItemAnalysisStatus,
} from "../../auditDetail/billingItems/table/status/billingItemAnalysisStatus";
import StatusLegend from "../../shared/StatusLegend/StatusLegend";
import "./AccountGuides.css";

function AccountGuides({ auditNumber, items }) {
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
    return [...guidesByNumber.values()];
  }, [items]);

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
                className={selectedGuide === guide.key ? "is-selected" : ""}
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
                  </span>
                </td>
                <td>{guide.provider}</td>
                <td>{guide.issuedDate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AccountFooter items={guides} showValues={false} />
    </section>
  );
}

export default AccountGuides;
