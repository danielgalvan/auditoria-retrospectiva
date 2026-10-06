import { useInterchangeDoctorsPage } from "./useInterchangeDoctorsPage";
import "./InterchangeDoctorsPage.css";

function tasyStatusLabel(status) {
  if (status === "A") return "Ativo";
  if (status === "I") return "Inativo";
  return status || "—";
}

function InterchangeDoctorsPage() {
  const page = useInterchangeDoctorsPage();

  return (
    <section className="card-container interchange-doctors-page">
      <header className="interchange-doctors-header">
        <h2>Médico Intercâmbio</h2>
        <p>Habilite os médicos que poderão ser selecionados no relatório de intercâmbio.</p>
      </header>

      <label className="interchange-doctors-search">
        Pesquisar médico
        <input
          type="search"
          value={page.filter}
          onChange={(event) => page.setFilter(event.target.value)}
          placeholder="Nome ou código"
        />
      </label>

      {page.error && (
        <div className="interchange-doctors-message is-error" role="alert">
          <span>{page.error}</span>
          <button type="button" onClick={page.loadDoctors} disabled={page.busy}>
            Tentar novamente
          </button>
        </div>
      )}
      {page.feedback && (
        <p className="interchange-doctors-message is-success" role="status">
          {page.feedback}
        </p>
      )}

      {page.loading ? (
        <p className="interchange-doctors-empty" role="status">
          Carregando médicos...
        </p>
      ) : page.visibleDoctors.length === 0 ? (
        <p className="interchange-doctors-empty">
          {page.doctors.length === 0
            ? "Nenhum médico elegível foi encontrado no Tasy."
            : "Nenhum médico corresponde à pesquisa."}
        </p>
      ) : (
        <div className="interchange-doctors-table-container">
          <table className="interchange-doctors-table">
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Médico</th>
                <th scope="col">Situação no Tasy</th>
                <th scope="col">Disponível no relatório</th>
              </tr>
            </thead>
            <tbody>
              {page.visibleDoctors.map((doctor) => (
                <tr key={doctor.code}>
                  <td>{doctor.code}</td>
                  <td>{doctor.name}</td>
                  <td>{tasyStatusLabel(doctor.tasyStatus)}</td>
                  <td>
                    <label className="interchange-doctors-active-control">
                      <input
                        type="checkbox"
                        checked={doctor.active}
                        disabled={page.busy}
                        aria-label={`Disponibilizar ${doctor.name} no relatório`}
                        onChange={(event) => page.setDoctorActive(doctor, event.target.checked)}
                      />
                      {doctor.active ? "Habilitado" : "Desabilitado"}
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default InterchangeDoctorsPage;
