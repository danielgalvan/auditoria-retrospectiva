import { formatAccountProviders } from "./accountGuideConfig";
import AccountGuideItemsTable from "./AccountGuideItemsTable";

function AccountGuideCard({
  account,
  audit,
  details,
  detailsClassName,
  columns,
  tableClassName,
  isExpanded,
  onToggle,
  selectedItem,
  onSelectItem,
  isTotalDiscounted,
  onDiscountItem,
  isReadOnly,
  checkedByKey,
  onToggleItemCheck,
  isChecklistLoading,
  checklistError,
  isChecklistUpdating,
}) {
  const headerDetails = details.filter((detail) => detail.showInHeader);
  const expandedDetails = details.filter((detail) => !detail.showInHeader);

  return (
    <article className={`account-guide${isExpanded ? " is-expanded" : ""}`}>
      <button
        type="button"
        className="account-guide-header"
        onClick={onToggle}
        aria-expanded={isExpanded}
      >
        <span className="account-guide-title">
          <span className="account-guide-arrow" aria-hidden="true">
            ›
          </span>
          <strong>Conta {account.number}</strong>
          {account.guideNumbers.length > 0 && (
            <span> — Guias: {account.guideNumbers.join(", ")}</span>
          )}
          {formatAccountProviders(account.providers) && (
            <span> — Prestador: {formatAccountProviders(account.providers)}</span>
          )}
          {account.status && (
            <span className={`guide-status ${getGuideStatusClass(account.status)}`}>
              {account.status}
            </span>
          )}
          {headerDetails.map((detail) => (
            <span className="account-guide-header-detail" key={detail.label}>
              <strong>{detail.label}:</strong> {detail.value(audit, account) || "—"}
            </span>
          ))}
        </span>
        <span className="account-guide-values">
          Qtd. cobrada: {account.totals.billed} | Qtd. glosada: {account.totals.discounted} | Qtd.
          autorizada: {account.totals.authorized} | Qtd. pendente: {account.totals.pending}
        </span>
        {isExpanded && (
          <GuideDetails
            audit={audit}
            account={account}
            details={expandedDetails}
            className={detailsClassName}
          />
        )}
      </button>
      {isExpanded && (
        <AccountGuideItemsTable
          account={account}
          columns={columns}
          tableClassName={tableClassName}
          selectedItem={selectedItem}
          onSelectItem={onSelectItem}
          isTotalDiscounted={isTotalDiscounted}
          onDiscountItem={onDiscountItem}
          isReadOnly={isReadOnly}
          checkedByKey={checkedByKey}
          onToggleItemCheck={onToggleItemCheck}
          isChecklistLoading={isChecklistLoading}
          checklistError={checklistError}
          isChecklistUpdating={isChecklistUpdating}
        />
      )}
    </article>
  );
}

function GuideDetails({ audit, account, details, className = "" }) {
  return (
    <span className={`procedure-guide-details ${className}`.trim()}>
      {details.map((detail) => (
        <span className="procedure-detail" key={detail.label}>
          <span>{detail.label}</span>
          <strong>{detail.value(audit, account) || "—"}</strong>
        </span>
      ))}
    </span>
  );
}

function getGuideStatusClass(status) {
  const normalizedStatus = String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalizedStatus.startsWith("analise concluida") || normalizedStatus.startsWith("autoriz"))
    return "authorized";
  if (normalizedStatus.startsWith("pendente") || normalizedStatus.startsWith("em analis"))
    return "in-analysis";
  if (normalizedStatus.startsWith("impede") || normalizedStatus.startsWith("negad"))
    return "denied";
  return "unknown";
}

export default AccountGuideCard;
