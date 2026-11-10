import AuditOccurrencesDialog from "./occurrences/AuditOccurrencesDialog";
import ItemOpinionsDialog from "./occurrences/ItemOpinionsDialog";
import ItemHistoryDialog from "./occurrences/ItemHistoryDialog";
import PendingIssueManagerDialog from "./pendingIssues/PendingIssueManagerDialog";
import ItemDiscountDialog from "./actions/discounts/item/ItemDiscountDialog";

function AuditAccountDialogs({
  auditNumber,
  accountNumber,
  billingTransactionId,
  occurrenceDialogItem,
  setOccurrenceDialogItem,
  itemOpinionsDialogItem,
  setItemOpinionsDialogItem,
  itemHistoryDialogItem,
  setItemHistoryDialogItem,
  pendingIssueDialogItem,
  setPendingIssueDialogItem,
  pendingIssues,
  isReadOnly,
  selectedDiscountItem,
  setSelectedDiscountItem,
  handleItemDiscount,
  isSavingItemGlosa,
  itemGlosaError,
}) {
  return (
    <>
      {occurrenceDialogItem && (
        <AuditOccurrencesDialog
          scope="item"
          auditNumber={auditNumber}
          accountNumber={accountNumber}
          transactionId={billingTransactionId}
          item={occurrenceDialogItem}
          isReadOnly={isReadOnly}
          onClose={() => setOccurrenceDialogItem(null)}
        />
      )}

      {itemOpinionsDialogItem && (
        <ItemOpinionsDialog
          auditNumber={auditNumber}
          item={itemOpinionsDialogItem}
          onClose={() => setItemOpinionsDialogItem(null)}
        />
      )}

      {itemHistoryDialogItem && (
        <ItemHistoryDialog
          auditNumber={auditNumber}
          item={itemHistoryDialogItem}
          onClose={() => setItemHistoryDialogItem(null)}
        />
      )}

      {pendingIssueDialogItem && (
        <PendingIssueManagerDialog
          auditNumber={auditNumber}
          item={pendingIssueDialogItem}
          issues={pendingIssues.items}
          isFinalized={pendingIssues.isFinalized}
          isReadOnly={isReadOnly}
          onClose={() => setPendingIssueDialogItem(null)}
          onChanged={pendingIssues.refresh}
        />
      )}

      {selectedDiscountItem && (
        <ItemDiscountDialog
          key={selectedDiscountItem.id}
          auditNumber={auditNumber}
          transactionId={billingTransactionId}
          item={selectedDiscountItem}
          onClose={() => setSelectedDiscountItem(null)}
          onConfirm={handleItemDiscount}
          isSaving={isSavingItemGlosa}
          submitError={itemGlosaError}
        />
      )}
    </>
  );
}

export default AuditAccountDialogs;
