import { useState } from "react";

import { useInterfaceConfiguration } from "../../../contexts/interfaceConfiguration";
import { formatQuantity } from "../../../utils/quantity";
import DiscountDialog from "../actions/discounts/dialogs/DiscountDialog";
import TissGlosaReasonPicker from "../actions/discounts/item/TissGlosaReasonPicker";
import { useTissGlosaReasons } from "../actions/discounts/item/useTissGlosaReasons";

function AdvanceAuditDecisionDialog({ item, onClose, onConfirm, isSaving = false }) {
  const { discountQuantityInput = "released" } = useInterfaceConfiguration();
  const {
    reasons: tissReasons,
    loading: tissReasonsLoading,
    loadError: tissReasonsLoadError,
  } = useTissGlosaReasons();
  const isReleasedQuantityInput = discountQuantityInput === "released";
  const requestedQuantity = Math.max(0, Number(item.requestedQuantity) || 0);
  const currentAuthorizedQuantity = Math.min(
    requestedQuantity,
    Math.max(0, Number(item.authorizedQuantity) || 0),
  );
  const initialQuantity = item.releasedAt
    ? isReleasedQuantityInput
      ? currentAuthorizedQuantity
      : requestedQuantity - currentAuthorizedQuantity
    : requestedQuantity;
  const [quantityInput, setQuantityInput] = useState(String(initialQuantity));
  const [quantityError, setQuantityError] = useState("");
  const [notes, setNotes] = useState(item.justification || "");
  const [selectedTissReason, setSelectedTissReason] = useState("");
  const [glosas, setGlosas] = useState(item.glosas || []);
  const [submitError, setSubmitError] = useState("");
  const enteredQuantity = Number(quantityInput) || 0;
  const isCounterDecision = quantityInput !== "" && enteredQuantity === 0;
  const motiveType = isReleasedQuantityInput
    ? isCounterDecision
      ? "N"
      : "S"
    : isCounterDecision
      ? "S"
      : "N";
  const discountedQuantity =
    quantityInput === ""
      ? 0
      : isReleasedQuantityInput
        ? Math.max(0, requestedQuantity - enteredQuantity)
        : Math.min(requestedQuantity, enteredQuantity);
  const authorizedQuantity = Math.max(0, requestedQuantity - discountedQuantity);
  const isTotalGloss =
    quantityInput !== "" &&
    (isReleasedQuantityInput ? enteredQuantity === 0 : enteredQuantity >= requestedQuantity);
  const canConfirm = Boolean(
    notes.trim() &&
    !isSaving &&
    requestedQuantity > 0 &&
    quantityInput !== "" &&
    enteredQuantity >= 0 &&
    enteredQuantity <= requestedQuantity,
  );

  async function handleConfirm() {
    if (!canConfirm) return;
    setSubmitError("");
    try {
      await onConfirm({
        notes: notes.trim(),
        authorizedQuantity,
        glosaSequences: glosas.map((glosa) => glosa.sequence),
      });
      onClose();
    } catch (error) {
      setSubmitError(error.message || "Não foi possível registrar a decisão do item da guia.");
    }
  }

  function updateQuantity(value) {
    const nextQuantity = Number(value) || 0;
    const nextCounterDecision = value !== "" && nextQuantity === 0;
    const nextMotiveType = isReleasedQuantityInput
      ? nextCounterDecision
        ? "N"
        : "S"
      : nextCounterDecision
        ? "S"
        : "N";
    if (nextMotiveType !== motiveType) {
      setNotes("");
    }
    setQuantityError("");
    setQuantityInput(value);
  }

  function handleQuantityChange(event) {
    const value = event.target.value;
    const quantity = Number(value);
    if (value && (quantity > requestedQuantity || quantity < 0)) {
      updateQuantity("");
      setQuantityError(
        `A quantidade ${isReleasedQuantityInput ? "liberada" : "glosada"} deve estar entre zero e a quantidade solicitada.`,
      );
      return;
    }
    updateQuantity(value);
  }

  function handleTotalGlossChange(event) {
    const checked = event.target.checked;
    updateQuantity(
      checked
        ? isReleasedQuantityInput
          ? "0"
          : String(requestedQuantity)
        : isReleasedQuantityInput
          ? String(requestedQuantity)
          : "",
    );
  }

  function addGlosa(reason) {
    if (!reason) return;
    setGlosas((current) =>
      current.some((glosa) => String(glosa.sequence) === String(reason.sequence))
        ? current
        : [...current, reason],
    );
    setSelectedTissReason("");
  }

  return (
    <DiscountDialog
      title={`${motiveType === "S" ? "Liberar" : "Glosar"} item da guia`}
      variant="item"
      onClose={onClose}
      onConfirm={handleConfirm}
      confirmDisabled={!canConfirm}
      confirmLabel={
        isSaving ? (
          <span className="discount-dialog__spinner" role="status" aria-label="Salvando decisão" />
        ) : (
          `Confirmar ${motiveType === "S" ? "liberação" : "glosa"}`
        )
      }
    >
      <div className="advance-audit-glosa-summary">
        <strong>{item.code || "Item da guia"}</strong>
        {item.description && <span>{item.description}</span>}
      </div>
      <div className="item-discount-values item-discount-values--quantities-only">
        <ReadOnlyField label="Quantidade solicitada" value={formatQuantity(requestedQuantity)} />
      </div>
      <div className="item-discount-entry-values item-discount-entry-values--quantities-only">
        <ReadOnlyField label="Quantidade glosada" value={formatQuantity(discountedQuantity)} />
        <ReadOnlyField label="Quantidade autorizada" value={formatQuantity(authorizedQuantity)} />
      </div>
      <label>
        <span>{isReleasedQuantityInput ? "Quantidade liberada" : "Quantidade glosada"}</span>
        <input
          className="item-discount-quantity-input"
          type="number"
          min="0"
          max={requestedQuantity}
          step="0.0001"
          value={quantityInput}
          onChange={handleQuantityChange}
          aria-invalid={Boolean(quantityError)}
        />
      </label>
      <label className="item-discount-checkbox">
        <input type="checkbox" checked={isTotalGloss} onChange={handleTotalGlossChange} />
        <span>Glosar o item por completo</span>
      </label>
      <section className="advance-audit-selected-glosas" aria-label="Glosas do item">
        <strong>Glosas do item (pode selecionar várias)</strong>
        <TissGlosaReasonPicker
          reasons={tissReasons}
          reasonSequence={selectedTissReason}
          onReasonChange={setSelectedTissReason}
          loading={tissReasonsLoading}
          loadError={tissReasonsLoadError}
          disabledReasonCodes={glosas.map((glosa) => glosa.code)}
          required={false}
          onAddReason={addGlosa}
          isAdding={false}
        />
        {glosas.length === 0 ? (
          <p>Nenhuma glosa TISS selecionada.</p>
        ) : (
          <ul>
            {glosas.map((glosa) => (
              <li key={glosa.sequence}>
                <span>
                  <strong>{glosa.code}</strong> — {glosa.description}
                </span>
                <button
                  type="button"
                  aria-label={`Remover glosa ${glosa.code}`}
                  onClick={() =>
                    setGlosas((current) =>
                      current.filter((entry) => String(entry.sequence) !== String(glosa.sequence)),
                    )
                  }
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {quantityError && (
        <p className="discount-dialog__error" role="alert">
          {quantityError}
        </p>
      )}

      <label>
        <span>Justificativa (obrigatória)</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={`Informe a justificativa da ${motiveType === "S" ? "liberação" : "glosa"}`}
          maxLength={4000}
          required
        />
      </label>
      {submitError && (
        <p className="discount-dialog__error" role="alert">
          {submitError}
        </p>
      )}
    </DiscountDialog>
  );
}

function ReadOnlyField({ label, value }) {
  return (
    <label>
      <span>{label}</span>
      <input value={value} readOnly />
    </label>
  );
}

export default AdvanceAuditDecisionDialog;
