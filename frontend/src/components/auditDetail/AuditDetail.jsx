import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { getAudits } from "../../services/auditsService";
import { getAuditBillingItems } from "../../services/billingItemsService";
import { getAuditTechnicalData } from "../../services/auditTechnicalDataService";
import { getBeneficiaryData } from "../../services/beneficiaryDataService";
import { getBillingBatchData } from "../../services/billingBatchDataService";

import AuditDetailHeader from "./auditDetailHeader/AuditDetailHeader";
import AuditTechnicalData from "./auditTechnicalData/AuditTechnicalData";
import BeneficiaryData from "./beneficiaryData/BeneficiaryData";
import BillingBatchData from "./billingBatchData/BillingBatchData";
import AuditProgress from "./auditProgress/AuditProgress";
import BillingItems from "./billingItems/BillingItems";

import "./AuditDetail.css";

function AuditDetail() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();

  const [audit, setAudit] = useState(null);
  const [technicalData, setTechnicalData] = useState(null);
  const [beneficiaryData, setBeneficiaryData] = useState(null);
  const [billingBatchData, setBillingBatchData] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const loadedAuditNumber = useRef(null);

  useEffect(() => {
    if (loadedAuditNumber.current === auditNumber) {
      return;
    }
    loadedAuditNumber.current = auditNumber;

    async function loadAuditDetail() {
      try {
        const [audits, items, technical, beneficiary, batchData] = await Promise.all([
          getAudits(),
          getAuditBillingItems(auditNumber),
          getAuditTechnicalData(auditNumber),
          getBeneficiaryData(auditNumber),
          getBillingBatchData(auditNumber),
        ]);

        const selectedAudit = audits.find(
          (item) => String(item.nrSeqAnalise) === auditNumber
        );

        setAudit(selectedAudit ?? null);
        setBillingItems(items);
        setTechnicalData(technical);
        setBeneficiaryData(beneficiary);
        setBillingBatchData(batchData);
      } catch (error) {
        if (error.code === "AUDIT_NOT_FOUND") {
          navigate("/", {
            replace: true,
            state: {
              infoMessage: `A auditoria nº ${auditNumber} não foi encontrada.`,
            },
          });
          return;
        }

        if (error.code === "BENEFICIARY_NOT_FOUND") {
          navigate("/", {
            replace: true,
            state: {
              infoMessage: `A auditoria nº ${auditNumber} não possui dados de beneficiário no Tasy.`,
            },
          });
          return;
        }

        console.error("Erro ao carregar detalhes da auditoria:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadAuditDetail();
  }, [auditNumber, navigate]);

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
        <AuditTechnicalData data={technicalData} />
        <BeneficiaryData data={beneficiaryData} />
        <BillingBatchData data={billingBatchData} />
      </section>

      <AuditProgress />

      <BillingItems items={billingItems} />
    </div>
  );
}

export default AuditDetail;
