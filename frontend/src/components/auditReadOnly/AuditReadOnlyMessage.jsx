import { READ_ONLY_AUDIT_MESSAGE } from "../../utils/auditEditability";

import "./AuditReadOnlyMessage.css";

function AuditReadOnlyMessage({ isReadOnly }) {
  if (!isReadOnly) return null;

  return <p className="audit-read-only-message" role="status">{READ_ONLY_AUDIT_MESSAGE}</p>;
}

export default AuditReadOnlyMessage;
