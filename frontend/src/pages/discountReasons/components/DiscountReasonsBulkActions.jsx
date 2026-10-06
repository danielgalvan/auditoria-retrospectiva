export default function DiscountReasonsBulkActions({ selection, bulkBusy }) {
  return (
    <div className="discount-reasons-bulk">
      <span>{selection.selectedSequences.length} selecionado(s)</span>
      <label>
        <span>Situação</span>
        <select
          value={selection.bulkActive}
          onChange={(event) => selection.setBulkActive(event.target.value)}
        >
          <option value="">Não alterar</option>
          <option value="active">Ativar</option>
          <option value="inactive">Inativar</option>
        </select>
      </label>
      <label>
        <span>Parecer</span>
        <select
          value={selection.bulkRequiresOpinion}
          onChange={(event) => selection.setBulkRequiresOpinion(event.target.value)}
        >
          <option value="">Não alterar</option>
          <option value="required">Obrigatório</option>
          <option value="optional">Opcional</option>
        </select>
      </label>
      <button
        type="button"
        disabled={bulkBusy || !selection.selectedSequences.length}
        onClick={selection.applyBulkChanges}
      >
        {bulkBusy ? "Salvando..." : "Aplicar aos selecionados"}
      </button>
    </div>
  );
}
