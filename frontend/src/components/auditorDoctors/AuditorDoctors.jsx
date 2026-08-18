import { useEffect, useState } from "react";
import {
  createAuditorDoctor,
  getAuditorDoctors,
  updateAuditorDoctor,
} from "../../services/auditorDoctorsService";
import "./AuditorDoctors.css";

const initialDoctor = {
  ds_nome: "",
  cd_crm: "",
};

function AuditorDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [doctor, setDoctor] = useState(initialDoctor);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editDoctor, setEditDoctor] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getAuditorDoctors()
      .then(setDoctors)
      .catch(() => setError("Não foi possível carregar os médicos auditores."));
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setDoctor((current) => ({ ...current, [name]: value }));
  }

  function startEdit(item) {
    setEditDoctor({
      ds_nome: item.ds_nome,
      cd_crm: item.cd_crm,
      ie_ativo: item.ie_ativo,
    });
    setEditingId(item.cd_medico);
    setError("");
  }

  function handleEditChange(event) {
    const { name, value } = event.target;
    setEditDoctor((current) => ({ ...current, [name]: value }));
  }

  async function saveEdit() {
    setIsSaving(true);
    setError("");

    try {
      const updatedDoctor = await updateAuditorDoctor(editingId, editDoctor);
      setDoctors((current) =>
        current.map((item) =>
          item.cd_medico === updatedDoctor.cd_medico ? updatedDoctor : item,
        ),
      );
      setEditingId(null);
      setEditDoctor(null);
    } catch {
      setError("Não foi possível atualizar o médico auditor.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const createdDoctor = await createAuditorDoctor(doctor);
      setDoctors((current) => [...current, createdDoctor]);
      setDoctor(initialDoctor);
    } catch {
      setError("Não foi possível cadastrar o médico auditor.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="auditor-doctors-page">
      <header className="auditor-doctors-header">
        <div>
          <h1>Cadastro Médico Auditor</h1>
          <p>Gerencie os profissionais disponíveis para os relatórios de intercâmbio.</p>
        </div>
      </header>

      <section className="auditor-doctors-card">
        <h2>Novo médico auditor</h2>

        <form className="auditor-doctors-form" onSubmit={handleSubmit}>
          <label>
            <span>Código do médico</span>
            <input value="Gerado automaticamente" disabled />
          </label>

          <label>
            <span>Nome</span>
            <input
              name="ds_nome"
              value={doctor.ds_nome}
              onChange={handleChange}
              required
            />
          </label>

          <label>
            <span>CRM</span>
            <input
              name="cd_crm"
              value={doctor.cd_crm}
              onChange={handleChange}
              required
            />
          </label>

          <div className="auditor-doctors-form-actions">
            <button type="submit" disabled={isSaving}>
              {isSaving ? "Salvando..." : "Adicionar médico"}
            </button>
          </div>
        </form>

        {error && <p className="auditor-doctors-error">{error}</p>}
      </section>

      <section className="auditor-doctors-card">
        <h2>Médicos cadastrados</h2>

        <div className="auditor-doctors-table-wrapper">
          <table className="auditor-doctors-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Nome</th>
                <th>CRM</th>
                <th>Ativo</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {doctors.map((item) => (
                <tr key={item.cd_medico}>
                  <td>{item.cd_medico}</td>
                  <td>
                    {editingId === item.cd_medico ? (
                      <input
                        name="ds_nome"
                        value={editDoctor.ds_nome}
                        onChange={handleEditChange}
                        aria-label="Nome do médico"
                      />
                    ) : (
                      item.ds_nome
                    )}
                  </td>
                  <td>
                    {editingId === item.cd_medico ? (
                      <input
                        name="cd_crm"
                        value={editDoctor.cd_crm}
                        onChange={handleEditChange}
                        aria-label="CRM do médico"
                      />
                    ) : (
                      item.cd_crm
                    )}
                  </td>
                  <td>
                    {editingId === item.cd_medico ? (
                      <select
                        name="ie_ativo"
                        value={editDoctor.ie_ativo}
                        onChange={handleEditChange}
                        aria-label="Status do médico"
                      >
                        <option value="1">Ativo</option>
                        <option value="0">Inativo</option>
                      </select>
                    ) : (
                      <span className={item.ie_ativo === "1" ? "doctor-status active" : "doctor-status inactive"}>
                        {item.ie_ativo === "1" ? "Ativo" : "Inativo"}
                      </span>
                    )}
                  </td>
                  <td className="auditor-doctors-actions">
                    {editingId === item.cd_medico ? (
                      <>
                        <button type="button" onClick={saveEdit} disabled={isSaving}>
                          Salvar
                        </button>
                        <button
                          type="button"
                          className="cancel-edit"
                          onClick={() => {
                            setEditingId(null);
                            setEditDoctor(null);
                          }}
                          disabled={isSaving}
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="edit-doctor"
                        onClick={() => startEdit(item)}
                        aria-label={`Editar ${item.ds_nome}`}
                        title="Editar médico"
                      >
                        ✎
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default AuditorDoctors;
