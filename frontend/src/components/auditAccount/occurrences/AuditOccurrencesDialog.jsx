import { useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import AuditOccurrences, { OccurrenceLegendControl } from "./AuditOccurrences";
import "./AuditOccurrencesDialog.css";

function AuditOccurrencesDialog({
  auditNumber,
  accountNumber,
  transactionId,
  scope = "item",
  item,
  isReadOnly = false,
  onClose,
}) {
  const accountOnly = scope === "account";
  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const title = accountOnly
    ? `Glosas e ocorrências da conta ${accountNumber || ""}`.trim()
    : `Glosas e ocorrências do item ${item?.type || ""}`.trim();

  return (
    <AppDialog
      title={title}
      className="audit-occurrences-dialog"
      onClose={onClose}
      closeLabel="Fechar glosas e ocorrências"
      footer={
        <div className="audit-occurrences-dialog__footer-content">
          <OccurrenceLegendControl
            isOpen={isLegendOpen}
            onToggle={() => setIsLegendOpen((open) => !open)}
            placement="above"
          />
          <button type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
      }
    >
      <AuditOccurrences
        auditNumber={auditNumber}
        accountNumber={accountOnly ? accountNumber : undefined}
        transactionId={transactionId}
        itemContext={item}
        accountOnly={accountOnly}
        isReadOnly={isReadOnly}
        showLegendControl={false}
        showTypeFilter
        showDetailsPanel
        legendOpen={isLegendOpen}
      />
    </AppDialog>
  );
}

export default AuditOccurrencesDialog;
