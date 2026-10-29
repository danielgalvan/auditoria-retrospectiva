import { useParams, useSearchParams } from "react-router-dom";

import AccountProtocolDialog from "../../components/auditAccount/actions/protocol/AccountProtocolDialog";
import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";

function AuditProtocolsPage() {
  const { auditNumber } = useParams();
  const [searchParams] = useSearchParams();
  const accountNumber = searchParams.get("nr_seq_conta");

  usePopupParentGuard();

  return (
    <AccountProtocolDialog
      auditNumber={auditNumber}
      accountNumber={accountNumber}
      onClose={() => window.close()}
      standalone
    />
  );
}

export default AuditProtocolsPage;
