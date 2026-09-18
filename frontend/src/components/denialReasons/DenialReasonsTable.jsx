function DenialReasonsTable({
  reasons,
  editingId,
  draft,
  isLoading,
  onStartEdit,
  onDraftChange,
  onSave,
  onCancel,
}) {
  return (
    <div className="denial-reasons-table-wrapper">
      <table className="denial-reasons-table">
        <thead>
          <tr>
            <th>Sequência</th>
            <th>Seq. motivo TASY</th>
            <th>Descrição do motivo</th>
            <th>Ativo</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {reasons.map((reason) => {
            const editing = editingId === reason.nr_sequencia;
            return (
              <tr key={reason.nr_sequencia}>
                <td>{reason.nr_sequencia}</td>
                <td>{reason.nr_seq_motivo_tasy}</td>
                <td>
                  {editing ? (
                    <input
                      name="ds_motivo"
                      value={draft.ds_motivo}
                      onChange={onDraftChange}
                      aria-label="Descrição do motivo"
                    />
                  ) : (
                    reason.ds_motivo || "Descrição não informada"
                  )}
                </td>
                <td>
                  {editing ? (
                    <select
                      name="ie_ativo"
                      value={draft.ie_ativo}
                      onChange={onDraftChange}
                      aria-label="Status do motivo"
                    >
                      <option value="1">Ativo</option>
                      <option value="0">Inativo</option>
                    </select>
                  ) : (
                    <span
                      className={
                        reason.ie_ativo === "1" ? "denial-status active" : "denial-status inactive"
                      }
                    >
                      {reason.ie_ativo === "1" ? "Ativo" : "Inativo"}
                    </span>
                  )}
                </td>
                <td className="denial-reasons-actions">
                  {editing ? (
                    <>
                      <button type="button" onClick={onSave} disabled={isLoading}>
                        Salvar
                      </button>
                      <button
                        type="button"
                        className="cancel-edit"
                        onClick={onCancel}
                        disabled={isLoading}
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="edit-reason"
                      onClick={() => onStartEdit(reason)}
                      aria-label={`Editar ${reason.ds_motivo || "motivo de glosa"}`}
                    >
                      ✎
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export default DenialReasonsTable;
