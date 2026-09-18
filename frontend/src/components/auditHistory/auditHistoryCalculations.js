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
      const group = groups[guide.provider] ?? { name: guide.provider, guides: [] };
      group.guides.push(guide);
      groups[guide.provider] = group;
      return groups;
    }, {}),
  ).map((group) => ({ ...group, totals: sumGuides(group.guides) }));
}
export function currency(value) {
  return value === null || value === undefined
    ? "N/A"
    : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}
