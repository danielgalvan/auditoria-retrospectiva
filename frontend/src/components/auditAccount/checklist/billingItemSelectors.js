import { getBillingItemAnalysisStatus } from "../../auditDetail/billingItems/table/status/billingItemAnalysisStatus";

export function attachAccountProviders(billingItems, items) {
  const providersByAccount = buildAccountProvidersIndex(billingItems);

  return items.map((item) => ({
    ...item,
    providers: providersByAccount.get(String(item.accountNumber || "").trim()) || [],
  }));
}

export function getAccountReferences(billingItems, accountNumber, locationState) {
  const accountItem = billingItems.find((item) => String(item.number) === String(accountNumber));
  return {
    guideNumber: locationState?.guideNumber || accountItem?.guideNumber || null,
    protocolNumber: locationState?.protocolNumber || accountItem?.protocolNumber || null,
  };
}

export function sortItemsByBillingAccountOrder(items, billingItems) {
  const accountOrder = new Map();
  billingItems.forEach((item) => {
    const accountNumber = String(item.number || "").trim();
    if (accountNumber && !accountOrder.has(accountNumber)) {
      accountOrder.set(accountNumber, accountOrder.size);
    }
  });

  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) => {
      const leftOrder =
        accountOrder.get(String(left.item.accountNumber || "").trim()) ?? Number.MAX_SAFE_INTEGER;
      const rightOrder =
        accountOrder.get(String(right.item.accountNumber || "").trim()) ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder || left.index - right.index;
    })
    .map(({ item }) => item);
}

export function selectGeneralItemsByExpenseType({
  billingItems,
  generalItems,
  billingHeader,
  expenseType,
  requiresMaterialAccount = false,
  requiresProcedureAccount = false,
  procedureType,
  excludeHonoraria = false,
  excludeParticipants = true,
}) {
  const providersByAccount = buildAccountProvidersIndex(billingItems);
  const headersByAccount = billingItems.reduce((headers, item) => {
    const accountKey = String(item.number);
    if (!headers.has(accountKey)) headers.set(accountKey, item);
    return headers;
  }, new Map());

  const selectedItems = generalItems
    .filter(
      (item) =>
        item.expenseType === expenseType &&
        (requiresMaterialAccount ? Boolean(item.materialAccountId) : !item.materialAccountId) &&
        (!requiresProcedureAccount ||
          (Boolean(item.procedureAccountId) &&
            (!excludeParticipants || !item.procedureParticipantId))) &&
        (!excludeHonoraria || !item.isHonorarium) &&
        (!procedureType || item.procedureType === procedureType),
    )
    .map((item) => {
      const account = headersByAccount.get(String(item.accountNumber));
      return {
        ...item,
        groupLabel: "Conta",
        accountNumber: item.accountNumber || "Não informada",
        guideNumber: item.guideNumber || "Não informada",
        guideStatus:
          account?.guideStatus ||
          getBillingItemAnalysisStatus(account?.status)?.label ||
          "Status não informado",
        providers: providersByAccount.get(String(item.accountNumber || "").trim()) || [],
        admissionType: billingHeader.admissionType || "",
        billingType: billingHeader.billingType || "",
      };
    });

  return sortItemsByBillingAccountOrder(selectedItems, billingItems);
}

export function buildGeneralAccountItems(billingItems, generalItems) {
  const accountsByNumber = new Map();
  const providersByAccount = buildAccountProvidersIndex(billingItems);

  billingItems.forEach((item) => {
    const accountNumber = String(item.number || "").trim();
    if (!accountNumber) return;

    if (!accountsByNumber.has(accountNumber)) {
      accountsByNumber.set(accountNumber, {
        ...item,
        number: accountNumber,
        guideNumbers: [],
        statuses: [],
      });
    }

    const account = accountsByNumber.get(accountNumber);
    addUnique(account.guideNumbers, item.guideNumber);
    addUnique(
      account.statuses,
      item.guideStatus || getBillingItemAnalysisStatus(item.status)?.label,
    );
  });

  generalItems.forEach((item) => {
    const accountNumber = String(item.accountNumber || "").trim();
    if (!accountNumber) return;
    if (!accountsByNumber.has(accountNumber)) {
      accountsByNumber.set(accountNumber, {
        number: accountNumber,
        guideNumbers: [],
        statuses: [],
      });
    }
    addUnique(accountsByNumber.get(accountNumber).guideNumbers, item.guideNumber);
  });

  return [...accountsByNumber.values()].map((account) => ({
    ...account,
    accountNumber: account.number,
    groupLabel: "Conta",
    accountStatus:
      account.statuses.length > 1
        ? "Status variável"
        : account.statuses[0] ||
          account.guideStatus ||
          getBillingItemAnalysisStatus(account.status)?.label ||
          "Status não informado",
    providers: providersByAccount.get(account.number) || [],
    guideItems: generalItems.filter(
      (item) => String(item.accountNumber || "").trim() === account.number,
    ),
  }));
}

function addUnique(values, value) {
  if (value && !values.includes(value)) values.push(value);
}

function buildAccountProvidersIndex(billingItems) {
  const providersByAccount = new Map();
  billingItems.forEach((item) => {
    const accountNumber = String(item.number || "").trim();
    if (!accountNumber) return;

    const providers = providersByAccount.get(accountNumber) || new Map();
    const provider = {
      code: String(item.providerId || "").trim(),
      name: String(item.provider || "").trim(),
    };
    if (provider.code || provider.name) {
      providers.set(`${provider.code}\u0000${provider.name}`, provider);
    }
    providersByAccount.set(accountNumber, providers);
  });

  return new Map(
    [...providersByAccount].map(([accountNumber, providers]) => [
      accountNumber,
      [...providers.values()],
    ]),
  );
}

export function getItemOriginTab(item) {
  if (item.isHonorarium) return "Honorários";
  if (item.expenseType === "4") return "Pacotes";
  if (item.expenseType === "3") return item.materialAccountId ? "Materiais" : "Diárias";
  if (item.expenseType === "2") return item.materialAccountId ? "Medicamentos" : "Taxas";
  if (item.expenseType === "7") return "OPME";
  if (item.expenseType === "1" && item.materialAccountId) return "Gases";
  if (item.procedureType === "HM") return "Proc. hemoterápicos";
  return "Procedimentos";
}
