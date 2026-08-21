import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { getAudits } from "../../services/auditsService";
import { getAuditBillingItems } from "../../services/billingItemsService";

import AuditDetailHeader from "./auditDetailHeader/AuditDetailHeader";
import AuditTechnicalData from "./auditTechnicalData/AuditTechnicalData";
import BeneficiaryData from "./beneficiaryData/BeneficiaryData";
import BillingBatchData from "./billingBatchData/BillingBatchData";
import AuditProgress from "./auditProgress/AuditProgress";
import BillingItems from "./billingItems/BillingItems";

import "./AuditDetail.css";

function AuditDetail() {
  const { auditNumber } = useParams();

  const [audit, setAudit] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadAuditDetail() {
      try {
        const [audits, items] = await Promise.all([
          getAudits(),
          getAuditBillingItems(auditNumber),
        ]);

        const selectedAudit = audits.find(
          (item) => String(item.nrSeqAnalise) === auditNumber
        );

        setAudit(selectedAudit ?? null);
        setBillingItems(items);
      } catch (error) {
        console.error("Erro ao carregar detalhes da auditoria:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadAuditDetail();
  }, [auditNumber]);

  if (isLoading) {
    return (
      <p className="audit-detail-feedback">
        Carregando auditoria...
      </p>
    );
  }

  if (!audit) {
    return (
      <p className="audit-detail-feedback">
        Auditoria não encontrada.
      </p>
    );
  }

  return (
    <div className="audit-detail">
      <AuditDetailHeader auditNumber={auditNumber} />

      <section className="audit-detail-data-grid">
        <AuditTechnicalData audit={audit} />
        <BeneficiaryData audit={audit} />
        <BillingBatchData audit={audit} />
      </section>

      <AuditProgress />

      <BillingItems items={billingItems} />
    </div>
  );
}

export default AuditDetail;
