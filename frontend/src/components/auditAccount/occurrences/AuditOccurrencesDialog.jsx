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
    ? `Ocorrências da conta ${accountNumber || ""}`.trim()
    : `Ocorrências do item ${item?.type || ""}`.trim();

  return (
    <AppDialog
      title={title}
      className="audit-occurrences-dialog"
      onClose={onClose}
      closeLabel="Fechar ocorrências"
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
        accountNumber={accountNumber}
        transactionId={transactionId}
        itemContext={item}
        accountOnly={accountOnly}
        isReadOnly={isReadOnly}
        showLegendControl={false}
        legendOpen={isLegendOpen}
        onToggleLegend={() => setIsLegendOpen((open) => !open)}
      />
    </AppDialog>
  );
}

export default AuditOccurrencesDialog;
