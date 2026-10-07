import { calculateQuantityTotals } from "./accountGuideConfig";

export function groupAccountGuideItems(items = []) {
  const accounts = new Map();

  items.forEach((item) => {
    const number = item.accountNumber || "Não informada";
    let account = accounts.get(number);

    if (!account) {
      account = {
        number,
        guideNumbers: new Set(),
        providers: [],
        statuses: new Set(),
        items: [],
      };
      accounts.set(number, account);
    }

    if (item.guideNumber) account.guideNumbers.add(item.guideNumber);
    if (item.guideStatus) account.statuses.add(item.guideStatus);
    account.providers.push(...(item.providers || []));
    account.items.push(item);
  });

  return [...accounts.values()].map((account) => {
    const statuses = [...account.statuses];
    return {
      ...account,
      guideNumbers: [...account.guideNumbers],
      status: statuses.length === 1 ? statuses[0] : statuses.length > 1 ? "Status variável" : "",
      totals: calculateQuantityTotals(account.items),
    };
  });
}
