import { useState } from "react";

import AppDialog from "../../dialog/AppDialog";
import DiscountReasonFields from "../actions/DiscountReasonFields";
import { useDiscountReasons } from "../actions/useDiscountReasons";
import "./OccurrenceActivationDialog.css";

function OccurrenceReasonDialog({
  title,
  motiveType,
  requiresOpinion = false,
  onClose,
  onConfirm,
}) {
  const [reason, setReason] = useState("");
  const [opinion, setOpinion] = useState("");
  const { reasons, loadError } = useDiscountReasons(motiveType);
  const selectedReason = reasons.find((item) => item.id === reason);

  return (
    <AppDialog
      title={title}
      onClose={onClose}
      className="occurrence-activation-dialog"
      footer={
        <>
          <button type="button" className="occurrence-activation-dialog__cancel" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={!reason || (requiresOpinion && !opinion.trim())}
            onClick={() =>
              onConfirm({
                reason,
                reasonDescription: selectedReason?.description || "",
                opinion: opinion.trim(),
              })
            }
          >
            Confirmar
          </button>
        </>
      }
    >
      <p className="occurrence-activation-dialog__description">
        Selecione o motivo e revise o parecer antes de confirmar.
      </p>
      <DiscountReasonFields
        reason={reason}
        notes={opinion}
        reasons={reasons}
        loadError={loadError}
        onReasonChange={setReason}
        onNotesChange={setOpinion}
      />
    </AppDialog>
  );
}

export default OccurrenceReasonDialog;
