import AuditMessageDetail from "./AuditMessageDetail";

function AuditMessageSendDetail({ message, onClose }) {
  return <AuditMessageDetail direction="sent" message={message} onClose={onClose} />;
}

export default AuditMessageSendDetail;
