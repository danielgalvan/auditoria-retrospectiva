import TissGlosaReasonPicker from "./TissGlosaReasonPicker";

function DiscountReasonFields({
  reason,
  notes,
  reasons,
  onReasonChange,
  onNotesChange,
  loadError,
  requiresOpinion = false,
  notesRequired = requiresOpinion,
  showRequiredIndicator = true,
  motiveType = "N",
  notesLabel = "Parecer",
  notesPlaceholder = "Informe o parecer da glosa",
  showTissReasonPicker = false,
  tissReasons = [],
  tissReasonSequence = "",
  onTissReasonChange = () => {},
  tissReasonsLoading = false,
  tissReasonsLoadError = "",
  tissReasonFallback = null,
  disabledTissCodes = [],
  tissReasonRequired = showTissReasonPicker,
  onAddTissReason,
  isAddingTissReason = false,
  tissPickerContent = null,
}) {
  function handleReasonChange(event) {
    const nextReason = event.target.value;
    const selected = reasons.find((item) => item.id === nextReason);
    onReasonChange(nextReason);
    onNotesChange(selected?.opinion || "");
  }

  return (
    <>
      {showTissReasonPicker && (
        <TissGlosaReasonPicker
          reasons={tissReasons}
          reasonSequence={tissReasonSequence}
          onReasonChange={onTissReasonChange}
          loading={tissReasonsLoading}
          loadError={tissReasonsLoadError}
          selectedReasonFallback={tissReasonFallback}
          disabledReasonCodes={disabledTissCodes}
          required={tissReasonRequired}
          onAddReason={onAddTissReason}
          isAdding={isAddingTissReason}
        />
      )}
      {tissPickerContent}

      <label>
        <span>
          {motiveType === "S" ? "Motivo da liberação" : "Motivo da glosa"}
          {showTissReasonPicker && (
            <span className="discount-dialog__required-indicator" aria-hidden="true">
              *
            </span>
          )}
        </span>
        <select
          className={reason ? "" : "is-placeholder"}
          value={reason}
          onChange={handleReasonChange}
          aria-required={showTissReasonPicker || undefined}
        >
          <option value="">Selecione o motivo</option>
          {reasons.map((item) => (
            <option key={item.id} value={item.id}>
              {item.description}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>
          {notesLabel}
          {showRequiredIndicator && notesRequired ? " (obrigatório)" : ""}
        </span>
        <textarea
          value={notes}
          aria-required={notesRequired}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder={notesPlaceholder}
        />
      </label>

      {loadError && <p className="discount-dialog__error">{loadError}</p>}
    </>
  );
}

export default DiscountReasonFields;
