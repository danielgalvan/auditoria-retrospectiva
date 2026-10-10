import AuditMessageDetail from "./AuditMessageDetail";

function AuditMessageReceivedDetail({ message, onClose }) {
  return (
    <AuditMessageDetail
      key={message.sequence}
      direction="received"
      message={message}
      onClose={onClose}
    />
  );
}

export default AuditMessageReceivedDetail;
