import { getReadOnlyAuditMessage } from "../../utils/auditEditability";

import "./AuditReadOnlyMessage.css";

function AuditReadOnlyMessage({ isReadOnly, status, statusCode, message }) {
  if (!isReadOnly) return null;

  return (
    <p className="audit-read-only-message" role="status">
      {getReadOnlyAuditMessage(status, statusCode, message)}
    </p>
  );
}

export default AuditReadOnlyMessage;
