import { useEffect, useState } from "react";
import {
  getDenialReasons,
  syncTasyDenialReasons,
  updateDenialReason,
} from "../../services/denialReasonsService";
import "./DenialReasons.css";

function DenialReasons() {
  const [reasons, setReasons] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getDenialReasons()
      .then(setReasons)
      .catch(() => setError("Não foi possível carregar os motivos de glosa."));
  }, []);

  function startEdit(reason) {
    setEditingId(reason.nr_sequencia);
    setDraft({
      ds_motivo: reason.ds_motivo,
      ie_ativo: reason.ie_ativo,
    });
    setError("");
  }

  function handleDraftChange(event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
  }

  async function saveEdit() {
    setIsLoading(true);
    setError("");

    try {
      const updatedReason = await updateDenialReason(editingId, draft);
      setReasons((current) =>
        current.map((item) =>
          item.nr_sequencia === updatedReason.nr_sequencia ? updatedReason : item,
        ),
      );
      setEditingId(null);
      setDraft(null);
    } catch {
      setError("Não foi possível atualizar o motivo de glosa.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleTasySearch() {
    setIsLoading(true);
    setError("");

    try {
      const syncedReasons = await syncTasyDenialReasons();
      setReasons(syncedReasons);
    } catch {
      setError("Não foi possível buscar os motivos no TASY.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="denial-reasons-page">
      <header className="denial-reasons-header">
        <div>
          <h1>Cadastro Motivo Glosa</h1>
          <p>Descrição e situação dos motivos utilizados na auditoria.</p>
        </div>

        <button type="button" onClick={handleTasySearch} disabled={isLoading}>
          {isLoading ? "Buscando..." : "Buscar motivos Tasy"}
        </button>
      </header>

      <section className="denial-reasons-card">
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
                const isEditing = editingId === reason.nr_sequencia;

                return (
                  <tr key={reason.nr_sequencia}>
                    <td>{reason.nr_sequencia}</td>
                    <td>{reason.nr_seq_motivo_tasy}</td>
                    <td>
                      {isEditing ? (
                        <input
                          name="ds_motivo"
                          value={draft.ds_motivo}
                          onChange={handleDraftChange}
                          placeholder="Informe a descrição do motivo"
                          aria-label="Descrição do motivo"
                        />
                      ) : (
                        reason.ds_motivo || "Descrição não informada"
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <select
                          name="ie_ativo"
                          value={draft.ie_ativo}
                          onChange={handleDraftChange}
                          aria-label="Status do motivo"
                        >
                          <option value="1">Ativo</option>
                          <option value="0">Inativo</option>
                        </select>
                      ) : (
                        <span className={reason.ie_ativo === "1" ? "denial-status active" : "denial-status inactive"}>
                          {reason.ie_ativo === "1" ? "Ativo" : "Inativo"}
                        </span>
                      )}
                    </td>
                    <td className="denial-reasons-actions">
                      {isEditing ? (
                        <>
                          <button type="button" onClick={saveEdit} disabled={isLoading}>
                            Salvar
                          </button>
                          <button
                            type="button"
                            className="cancel-edit"
                            onClick={() => {
                              setEditingId(null);
                              setDraft(null);
                            }}
                            disabled={isLoading}
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="edit-reason"
                          onClick={() => startEdit(reason)}
                          title="Editar motivo"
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

        {error && <p className="denial-reasons-error">{error}</p>}
      </section>
    </main>
  );
}

export default DenialReasons;
