function DiscountReasonFields({
  reason,
  notes,
  reasons,
  onReasonChange,
  onNotesChange,
  loadError,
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
        <span>Motivo da glosa</span>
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
        <span>Parecer</span>
        <textarea
          value={notes}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder="Informe o parecer da glosa"
        />
      </label>

      {loadError && <p className="discount-dialog__error">{loadError}</p>}
    </>
  );
}

export default DiscountReasonFields;
