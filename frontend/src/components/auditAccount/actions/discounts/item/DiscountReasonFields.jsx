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
}) {
  function handleReasonChange(event) {
    const nextReason = event.target.value;
    const selected = reasons.find((item) => item.id === nextReason);
    onReasonChange(nextReason);
    onNotesChange(selected?.opinion || "");
  }

  return (
    <>
      <label>
        <span>{motiveType === "S" ? "Motivo da liberação" : "Motivo da glosa"}</span>
        <select value={reason} onChange={handleReasonChange}>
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
