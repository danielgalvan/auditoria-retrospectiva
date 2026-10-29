const AUDIT_BENEFICIARY_TYPE_LABELS = {
  local: "Local",
  interchange: "Intercâmbio",
};

export function getAuditBeneficiaryTypeLabel(value, fallback = "—") {
  return AUDIT_BENEFICIARY_TYPE_LABELS[value] || fallback;
}
