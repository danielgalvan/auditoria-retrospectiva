import { Link } from "react-router-dom";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("pt-BR");
}

function DiscountReasonDetail({
  basePath,
  title,
  reason,
  loading,
  busy,
  error,
  feedback,
  onSave,
  onCancel,
}) {
  return (
    <>
      <header className="discount-reasons-detail-header">
        <Link to={basePath}>← Voltar</Link>
        <h2>{title} — Detalhe</h2>
      </header>
      {loading ? (
        <p role="status">Carregando motivo...</p>
      ) : !reason ? (
        <p role="alert">{error || "Motivo não encontrado no catálogo ativo do Tasy."}</p>
      ) : (
        <form
          key={`${reason.sequence}:${reason.active}:${reason.requiresOpinion}:${reason.opinion}`}
          className="discount-reasons-detail"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            onSave({
              active: form.elements.namedItem("active").checked,
              requiresOpinion: form.elements.namedItem("requiresOpinion").checked,
              opinion: form.elements.namedItem("opinion").value,
            });
          }}
        >
          <label>
            <span>Código Tasy</span>
            <input value={reason.sequence} readOnly />
          </label>
          <div className="discount-reasons-detail-readonly discount-reasons-detail__wide">
            <span>Motivo</span>
            <div className="discount-reasons-detail-readonly-value">{reason.description}</div>
          </div>
          <label className="discount-reasons-check">
            <input name="active" type="checkbox" defaultChecked={reason.active} />
            <span>Ativo na interface</span>
          </label>
          <label className="discount-reasons-check">
            <input name="requiresOpinion" type="checkbox" defaultChecked={reason.requiresOpinion} />
            <span>Obriga parecer</span>
          </label>
          <label className="discount-reasons-detail__wide">
            <span>Parecer padrão do Tasy</span>
            <textarea name="opinion" defaultValue={reason.opinion} maxLength={4000} rows={7} />
          </label>
          <div className="discount-reasons-detail-meta">
            Última alteração: {reason.updatedBy || "—"} · {formatDate(reason.updatedAt)}
          </div>
          {error && (
            <p className="discount-reasons-message is-error" role="alert">
              {error}
            </p>
          )}
          {feedback && (
            <p className="discount-reasons-message is-success" role="status">
              {feedback}
            </p>
          )}
          <div className="discount-reasons-detail-actions">
            <button type="button" onClick={onCancel}>
              Cancelar
            </button>
            <button type="submit" disabled={busy}>
              {busy ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}

export default DiscountReasonDetail;
