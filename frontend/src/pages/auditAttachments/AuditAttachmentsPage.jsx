import { useLocation, useParams } from "react-router-dom";

import AccountAttachmentsDialog from "../../components/auditAccount/actions/attachments/AccountAttachmentsDialog";
import { usePopupParentGuard } from "../../hooks/usePopupParentGuard";

function AuditAttachmentsPage() {
  const { auditNumber } = useParams();
  const { search } = useLocation();
  const isReadOnly = new URLSearchParams(search).get("read_only") === "true";

  usePopupParentGuard();

  return (
    <AccountAttachmentsDialog
      auditNumber={auditNumber}
      isReadOnly={isReadOnly}
      onClose={() => window.close()}
      standalone
    />
  );
}

export default AuditAttachmentsPage;
