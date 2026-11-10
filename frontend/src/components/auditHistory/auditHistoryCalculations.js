import { formatOptionalCurrency } from "../../utils/billingTotals";
import { displayValue } from "../../utils/displayValue";

export function sumGuides(guides) {
  return guides.reduce(
    (total, guide) => ({
      original: total.original + (Number(guide.originalValue) || 0),
      current: total.current + (Number(guide.currentValue) || 0),
      discount: total.discount + (Number(guide.discountValue) || 0),
      items: total.items + (Number(guide.itemQuantity) || 0),
    }),
    { original: 0, current: 0, discount: 0, items: 0 },
  );
}
export function groupGuidesByProvider(guides) {
  return Object.values(
    guides.reduce((groups, guide) => {
      const provider = displayValue(guide.provider);
      const group = groups[provider] ?? { name: provider, guides: [] };
      group.guides.push(guide);
      groups[provider] = group;
      return groups;
    }, {}),
  ).map((group) => ({ ...group, totals: sumGuides(group.guides) }));
}
export function currency(value) {
  return formatOptionalCurrency(value);
}
