import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { getAuditBillingItems } from "../../services/billingItemsService";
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
  const location = useLocation();

  const [audit, setAudit] = useState(null);
  const [technicalData, setTechnicalData] = useState(null);
  const [beneficiaryData, setBeneficiaryData] = useState(null);
  const [billingBatchData, setBillingBatchData] = useState(null);
  const [billingItems, setBillingItems] = useState([]);
  const [billingItemsTransactionId, setBillingItemsTransactionId] = useState(null);
  const [isRefreshingBillingItems, setIsRefreshingBillingItems] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const loadedAuditNumber = useRef(null);

  useEffect(() => {
    if (loadedAuditNumber.current === auditNumber) {
      return;
    }
    loadedAuditNumber.current = auditNumber;

    async function loadAuditDetail() {
      try {
        const selectedAudit = location.state?.audit || JSON.parse(sessionStorage.getItem("selectedAudit") || "null");
        if (!selectedAudit || String(selectedAudit.nrSeqAnalise) !== auditNumber) {
          setAudit(null);
          return;
        }
        const [itemsResponse, beneficiary, batchData] = await Promise.all([
          getAuditBillingItems(auditNumber),
          getBeneficiaryData(auditNumber, selectedAudit.nrIdTransacao),
          getBillingBatchData(auditNumber, selectedAudit.nrIdTransacao),
        ]);
        setAudit(selectedAudit);
        setBillingItems(itemsResponse.items);
        setBillingItemsTransactionId(itemsResponse.transactionId);
        setTechnicalData({
          auditNumber: selectedAudit.nrSeqAnalise,
          status: selectedAudit.status,
          periodStart: selectedAudit.startDate,
          periodEnd: selectedAudit.endDate,
          amountPresented: selectedAudit.presentedValue,
          amountCalculated: selectedAudit.calculatedValue,
          amountDiscounted: selectedAudit.discountedValue,
          amountReleased: selectedAudit.releasedValue,
          auditor: selectedAudit.responsible,
        });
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
  }, [auditNumber, location.state, navigate]);

  async function handleRefreshBillingItems() {
    setIsRefreshingBillingItems(true);
    try {
      const itemsResponse = await getAuditBillingItems(auditNumber);
      setBillingItems(itemsResponse.items);
      setBillingItemsTransactionId(itemsResponse.transactionId);
    } catch (error) {
      console.error("Erro ao atualizar itens faturados:", error);
    } finally {
      setIsRefreshingBillingItems(false);
    }
  }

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

      <BillingItems
        auditNumber={auditNumber}
        items={billingItems}
        transactionId={billingItemsTransactionId}
        beneficiaryCode={beneficiaryData?.codBeneficiario}
        referenceDate={technicalData?.periodStart}
        isRefreshing={isRefreshingBillingItems}
        onRefresh={handleRefreshBillingItems}
      />
    </div>
  );
}

export default AuditDetail;
