import AuditMessageDetail from "./AuditMessageDetail";

function AuditMessageReceivedDetail({ message, onClose }) {
  return <AuditMessageDetail direction="received" message={message} onClose={onClose} />;
}

export default AuditMessageReceivedDetail;
