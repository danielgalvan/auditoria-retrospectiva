function PendingIssueForm({ initialValue, isSaving, onCancel, onSubmit }) {
  function submit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    onSubmit({
      title: String(formData.get("title") || "").trim(),
      text: String(formData.get("text") || "").trim(),
    });
  }

  return (
    <form className="pending-issue-form" onSubmit={submit}>
      <label>
        Título
        <input
          name="title"
          type="text"
          required
          maxLength={200}
          defaultValue={initialValue?.title || ""}
          autoFocus
        />
      </label>
      <label>
        Texto livre
        <textarea
          name="text"
          required
          maxLength={4000}
          rows={5}
          defaultValue={initialValue?.text || ""}
        />
      </label>
      <div className="pending-issue-form__actions">
        <button type="button" className="pending-issue-secondary" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" disabled={isSaving}>
          {isSaving ? "Salvando..." : initialValue ? "Salvar alterações" : "Registrar pendência"}
        </button>
      </div>
    </form>
  );
}

export default PendingIssueForm;
