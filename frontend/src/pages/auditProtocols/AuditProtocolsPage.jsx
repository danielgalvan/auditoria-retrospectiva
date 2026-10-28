import { useParams } from "react-router-dom";

import AccountProtocolDialog from "../../components/auditAccount/actions/protocol/AccountProtocolDialog";
import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";

function AuditProtocolsPage() {
  const { auditNumber } = useParams();

  usePopupParentGuard();

  return (
    <AccountProtocolDialog auditNumber={auditNumber} onClose={() => window.close()} standalone />
  );
}

export default AuditProtocolsPage;
