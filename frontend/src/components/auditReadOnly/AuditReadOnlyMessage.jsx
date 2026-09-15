import { getReadOnlyAuditMessage } from "../../utils/auditEditability";

import "./AuditReadOnlyMessage.css";

function AuditReadOnlyMessage({ isReadOnly, status, statusCode }) {
  if (!isReadOnly) return null;

  return <p className="audit-read-only-message" role="status">{getReadOnlyAuditMessage(status, statusCode)}</p>;
}

export default AuditReadOnlyMessage;
