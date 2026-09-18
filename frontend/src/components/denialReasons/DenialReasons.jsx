import { useEffect, useState } from "react";
import {
  getDenialReasons,
  syncTasyDenialReasons,
  updateDenialReason,
} from "../../services/denialReasonsService";
import DenialReasonsTable from "./DenialReasonsTable";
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
        <DenialReasonsTable
          reasons={reasons}
          editingId={editingId}
          draft={draft}
          isLoading={isLoading}
          onStartEdit={startEdit}
          onDraftChange={handleDraftChange}
          onSave={saveEdit}
          onCancel={() => {
            setEditingId(null);
            setDraft(null);
          }}
        />

        {error && <p className="denial-reasons-error">{error}</p>}
      </section>
    </main>
  );
}

export default DenialReasons;
