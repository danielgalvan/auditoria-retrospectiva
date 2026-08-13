import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { getAuditBillingItems, getAudits } from "../../services/auditService";

import AuditTechnicalData from "./AuditTechnicalData/AuditTechnicalData";
import BeneficiaryData from "./BeneficiaryData/BeneficiaryData";
import BillingBatchData from "./BillingBatchData/BillingBatchData";
import AuditProgress from "./AuditProgress/AuditProgress";
import BillingItems from "./BillingItems/BillingItems";

import "./AuditDetail.css";

function AuditDetail() {
  const navigate = useNavigate();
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
          (item) => String(item.number) === auditNumber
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
      <div className="page-header audit-detail-header">
        <button
          className="back-button"
          type="button"
          onClick={() => navigate("/")}
        >
          ← Voltar
        </button>

        <h1>Auditoria – nº {auditNumber}</h1>
      </div>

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