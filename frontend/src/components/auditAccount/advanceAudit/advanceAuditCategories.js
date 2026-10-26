export const ADVANCE_AUDIT_CATEGORY_TABS = [
  "Procedimentos",
  "Pacotes",
  "Diárias",
  "Taxas",
  "Materiais",
  "Medicamentos",
  "OPME",
  "Gases",
  "Proc. hemoterápicos",
  "Honorários",
];

export function isAdvanceAuditCategoryTab(tab) {
  return ADVANCE_AUDIT_CATEGORY_TABS.includes(tab);
}
