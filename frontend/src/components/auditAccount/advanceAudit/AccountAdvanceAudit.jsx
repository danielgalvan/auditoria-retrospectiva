import AdvanceAuditGuides from "./AdvanceAuditGuides";

function AccountAdvanceAudit({ data, isLoading, error, ...itemActions }) {
  return (
    <AdvanceAuditGuides
      data={data}
      isLoading={isLoading}
      error={error}
      title="Guias da auditoria antecipada"
      {...itemActions}
    />
  );
}

export default AccountAdvanceAudit;
