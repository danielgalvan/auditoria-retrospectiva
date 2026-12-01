import AccountHeader from "./header/AccountHeader";
import AccountTabs from "./tabs/AccountTabs";
import AccountData from "./data/AccountData";
import PendingIssuesPanel from "./pendingIssues/PendingIssuesPanel";
import AuditAccountDialogs from "./AuditAccountDialogs";
import AuditAccountTabWorkspace from "./AuditAccountTabWorkspace";
import AccountActions from "./actions/AccountActions";
import { BillingItemSelectionProvider } from "./selection/BillingItemSelectionProvider";
import useAuditAccountController from "./useAuditAccountController";
import "./AuditAccount.css";

function AuditAccount() {
  const page = useAuditAccountController();

  return (
    <div
      className={`audit-account${page.isReadOnly ? " is-read-only" : ""}${
        page.details.isExpanded ? " has-expanded-details" : ""
      }`}
    >
      <AccountHeader {...page.headerProps} />

      {page.details.isExpanded && (
        <div id="audit-account-details" className="audit-account-content">
          <section className="audit-account-main">
            <AccountData audit={page.details.audit} isReadOnly={page.details.isReadOnly} />
          </section>

          <PendingIssuesPanel
            issues={page.details.pendingIssues.items}
            items={page.details.billingGeneralItems}
            isLoading={page.details.pendingIssues.isLoading}
            error={page.details.pendingIssues.error}
            onSelectIssue={page.details.onSelectIssue}
          />
        </div>
      )}

      <BillingItemSelectionProvider value={page.selectionContext}>
        <AccountActions {...page.accountActionsProps} />
        <AccountTabs activeTab={page.activeTab} onTabChange={page.handleTabChange} />

        {page.loadError && (
          <p className="audit-account-load-error" role="alert">
            {page.loadError}
          </p>
        )}
        {page.itemGlosaError && !page.dialogProps.selectedDiscountItem && (
          <p className="audit-account-load-error" role="alert">
            {page.itemGlosaError}
          </p>
        )}

        <AuditAccountTabWorkspace
          providers={page.tabProviders}
          contentProps={page.tabContentProps}
        />
        <AuditAccountDialogs {...page.dialogProps} />
      </BillingItemSelectionProvider>
    </div>
  );
}

export default AuditAccount;
