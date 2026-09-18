import { getBillingItemAnalysisStatus } from "../auditDetail/billingItems/billingItemAnalysisStatus";

export function selectAccountItems(billingItems, accountNumber) {
  return billingItems.filter((item) => String(item.number) === String(accountNumber));
}

export function getAccountReferences(billingItems, accountNumber, locationState) {
  const accountItem = billingItems.find((item) => String(item.number) === String(accountNumber));
  return {
    guideNumber: locationState?.guideNumber || accountItem?.guideNumber || null,
    protocolNumber: locationState?.protocolNumber || accountItem?.protocolNumber || null,
  };
}

export function selectGeneralItemsByExpenseType({
  billingItems,
  generalItems,
  billingHeader,
  expenseType,
  requiresMaterialAccount = false,
  requiresProcedureAccount = false,
  procedureType,
}) {
  const headersByGuide = billingItems.reduce((headers, item) => {
    const guideKey = String(item.guideNumber);
    if (!headers.has(guideKey)) headers.set(guideKey, item);
    return headers;
  }, new Map());

  return generalItems
    .filter(
      (item) =>
        item.expenseType === expenseType &&
        (requiresMaterialAccount ? Boolean(item.materialAccountId) : !item.materialAccountId) &&
        (!requiresProcedureAccount ||
          (Boolean(item.procedureAccountId) && !item.procedureParticipantId)) &&
        (!procedureType || item.procedureType === procedureType),
    )
    .map((item) => {
      const guide = headersByGuide.get(String(item.guideNumber));
      return {
        ...item,
        groupLabel: "Guia",
        guideNumber: item.guideNumber || "Não informada",
        guideLabel: guide?.type || item.type || "Tipo de guia não informado",
        guideStatus:
          guide?.guideStatus ||
          getBillingItemAnalysisStatus(guide?.status)?.label ||
          "Status não informado",
        admissionType: billingHeader.admissionType || "",
        billingType: billingHeader.billingType || "",
      };
    });
}

export function buildGeneralAccountItems(billingItems, generalItems) {
  return billingItems.map((item) => {
    const hasGuide = Boolean(item.guideNumber);
    return {
      ...item,
      groupLabel: hasGuide ? "Guia" : "Conta",
      guideNumber: item.guideNumber || item.number,
      guideItems: generalItems.filter((generalItem) =>
        hasGuide
          ? String(generalItem.guideNumber) === String(item.guideNumber)
          : !generalItem.guideNumber,
      ),
    };
  });
}

export function getItemOriginTab(item) {
  if (item.expenseType === "4") return "Pacotes";
  if (item.expenseType === "3") return item.materialAccountId ? "Materiais" : "Diárias";
  if (item.expenseType === "2") return item.materialAccountId ? "Medicamentos" : "Taxas";
  if (item.expenseType === "7") return "OPME";
  if (item.expenseType === "1" && item.materialAccountId) return "Gases";
  if (item.procedureType === "HM") return "Proc. hemoterápicos";
  return "Procedimentos";
}
