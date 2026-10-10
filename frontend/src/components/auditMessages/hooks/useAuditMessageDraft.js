import { useState } from "react";

function buildDraft(message) {
  return {
    account_number: message.account_number || "",
    provider_guide: message.provider_guide || "",
    operator_guide: message.operator_guide || "",
    document_number_1: message.document_number_1 || "",
    document_number_2: message.document_number_2 || "",
    provider_batch: message.provider_batch || "",
    origin_auditor_type: String(message.origin_auditor_type || ""),
    origin_auditor_code: message.origin_auditor_code || "",
    origin_auditor: message.origin_auditor || "",
    origin_council_number: message.origin_council_number || "",
    origin_council_uf: message.origin_council_uf || "",
    destination_auditor_type: String(message.destination_auditor_type || ""),
    destination_auditor: message.destination_auditor || "",
    destination_council_number: message.destination_council_number || "",
    destination_council_uf: message.destination_council_uf || "",
    message: message.message || "",
  };
}

export function useAuditMessageDraft({ direction, message, onSave, isReadOnly }) {
  const [draft, setDraft] = useState(() => buildDraft(message));
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const isSent = direction === "sent";
  const readOnly = isReadOnly || !isSent || message.status === "S";

  function handleChange(event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
    setSaveError("");
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveError("");
    try {
      await onSave?.(draft);
    } catch (error) {
      setSaveError(error.message || "Não foi possível salvar a mensagem.");
    } finally {
      setIsSaving(false);
    }
  }

  return { draft, saveError, isSaving, isSent, readOnly, handleChange, handleSave };
}
