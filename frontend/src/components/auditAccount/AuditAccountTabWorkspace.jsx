import AuditOccurrenceProtocolsProvider from "./occurrences/AuditOccurrenceProtocolsProvider";
import { ItemOpinionsActionsProvider } from "./occurrences/ItemOpinionsActionsContext";
import { ItemHistoryActionsProvider } from "./occurrences/ItemHistoryActionsContext";
import { PendingIssueActionsProvider } from "./pendingIssues/PendingIssueActionsContext";
import AuditAccountTabContent from "./AuditAccountTabContent";

function AuditAccountTabWorkspace({ providers, contentProps }) {
  const { key: contentKey, ...tabContentProps } = contentProps;

  return (
    <PendingIssueActionsProvider
      value={{
        counts: providers.pendingIssueCounts,
        onOpenPendingIssues: providers.onOpenPendingIssues,
      }}
    >
      <AuditOccurrenceProtocolsProvider
        protocols={providers.occurrenceProtocols}
        onOpenProtocol={providers.onOpenProtocol}
      >
        <ItemOpinionsActionsProvider value={{ onOpenItemOpinions: providers.onOpenItemOpinions }}>
          <ItemHistoryActionsProvider value={{ onOpenItemHistory: providers.onOpenItemHistory }}>
            <AuditAccountTabContent key={contentKey} {...tabContentProps} />
          </ItemHistoryActionsProvider>
        </ItemOpinionsActionsProvider>
      </AuditOccurrenceProtocolsProvider>
    </PendingIssueActionsProvider>
  );
}

export default AuditAccountTabWorkspace;
