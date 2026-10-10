import AuditMessageDetail from "./AuditMessageDetail";
import {
  createAuditMessageSend,
  updateAuditMessageSend,
} from "../../../services/messages/audit/auditMessageSendService";

function AuditMessageSendDetail({ auditNumber, message, onClose, onSaved, isReadOnly = false }) {
  async function save(draft) {
    const payload = {
      ...draft,
      account_number: draft.account_number ? Number(draft.account_number) : null,
      origin_auditor_code: draft.origin_auditor_code ? Number(draft.origin_auditor_code) : null,
    };
    const saved = message.sequence
      ? await updateAuditMessageSend(auditNumber, message.sequence, payload)
      : await createAuditMessageSend(auditNumber, payload);
    onSaved(saved);
    onClose();
  }
  return (
    <AuditMessageDetail
      key={message.sequence ?? "new"}
      direction="sent"
      message={message}
      onClose={onClose}
      onSave={save}
      isReadOnly={isReadOnly}
    />
  );
}

export default AuditMessageSendDetail;
