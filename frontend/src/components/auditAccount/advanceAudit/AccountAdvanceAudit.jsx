import AdvanceAuditGuides from "./AdvanceAuditGuides";

function AccountAdvanceAudit({ auditNumber, data, isLoading, error, ...itemActions }) {
  return (
    <AdvanceAuditGuides
      auditNumber={auditNumber}
      data={data}
      isLoading={isLoading}
      error={error}
      title="Guias da auditoria antecipada"
      {...itemActions}
    />
  );
}

export default AccountAdvanceAudit;
