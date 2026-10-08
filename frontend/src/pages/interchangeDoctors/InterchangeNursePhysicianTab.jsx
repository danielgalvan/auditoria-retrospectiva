import CatalogFilterPreferenceFeedback from "../../components/catalogs/CatalogFilterPreferenceFeedback";
import { useInterchangeNursePhysicianPage } from "./useInterchangeNursePhysicianPage";

function InterchangeNursePhysicianTab({ teamMembers, teamLoading, teamError, onRetryTeam }) {
  const page = useInterchangeNursePhysicianPage(teamMembers);
  const physicians = teamMembers.filter((member) => member.role === "Médica");

  return (
    <>
      <div
        className="interchange-doctors-filters"
        role="group"
        aria-label="Filtros dos vínculos entre enfermeiros e médicos"
      >
        <label>
          <span>Enfermeiro</span>
          <input
            type="search"
            value={page.nurseFilter}
            onChange={(event) => page.setNurseFilter(event.target.value)}
          />
        </label>
        <label>
          <span>Médico vinculado</span>
          <input
            type="search"
            value={page.doctorFilter}
            onChange={(event) => page.setDoctorFilter(event.target.value)}
          />
        </label>
        <label>
          <span>Habilitado</span>
          <select
            aria-label="Filtrar por habilitação do vínculo"
            value={page.activeFilter}
            onChange={(event) => page.setActiveFilter(event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="active">Habilitados</option>
            <option value="inactive">Desabilitados</option>
          </select>
        </label>
        <button
          className="interchange-doctors-clear-filters"
          type="button"
          disabled={!page.hasActiveFilters}
          onClick={page.clearFilters}
        >
          Limpar filtros
        </button>
      </div>

      <CatalogFilterPreferenceFeedback
        className="interchange-doctors-message"
        loadError={page.filterPreferenceLoadError}
        saveError={page.filterPreferenceSaveError}
        isSaving={page.filterPreferenceSaving}
        onRetryLoad={page.retryFilterLoad}
        onRetrySave={page.retryFilterSave}
      />

      {teamError && (
        <div className="interchange-doctors-message is-error" role="alert">
          <span>{teamError}</span>
          <button type="button" onClick={onRetryTeam} disabled={teamLoading}>
            Tentar carregar a equipe novamente
          </button>
        </div>
      )}
      {page.error && (
        <div className="interchange-doctors-message is-error" role="alert">
          <span>{page.error}</span>
          <button type="button" onClick={page.loadLinks}>
            Tentar carregar os vínculos novamente
          </button>
        </div>
      )}
      {page.feedback && (
        <p className="interchange-doctors-message is-success" role="status">
          {page.feedback}
        </p>
      )}

      {teamLoading || page.loading ? (
        <p className="interchange-doctors-empty" role="status">
          Carregando equipe e vínculos...
        </p>
      ) : teamError ? null : page.visibleNurses.length === 0 ? (
        <p className="interchange-doctors-empty">
          {teamMembers.some((member) => member.role === "Enfermagem")
            ? "Nenhum enfermeiro corresponde aos filtros."
            : "Nenhum usuário com papel Enfermagem foi encontrado na aba Funções."}
        </p>
      ) : (
        <div className="interchange-doctors-table-container">
          <table className="interchange-doctors-table interchange-nurse-physician-table">
            <thead>
              <tr>
                <th scope="col">Enfermeiro</th>
                <th scope="col">Médico</th>
                <th scope="col">Habilitado</th>
              </tr>
            </thead>
            <tbody>
              {page.visibleNurses.map(({ nurse, link, doctor }) => {
                const nurseSequence = String(nurse.code);
                const doctorSequence = link.doctorMemberSequence
                  ? String(link.doctorMemberSequence)
                  : "";
                const physicianIsAvailable = physicians.some(
                  (physician) => String(physician.code) === doctorSequence,
                );
                const rowBusy = page.busyNurseSequences.includes(nurseSequence);

                return (
                  <tr key={nurseSequence}>
                    <td>
                      <span>{nurse.name}</span>
                      {nurse.username && <small>{nurse.username}</small>}
                    </td>
                    <td>
                      <select
                        aria-label={`Médico par de ${nurse.name}`}
                        value={doctorSequence}
                        disabled={rowBusy || teamLoading}
                        onChange={(event) =>
                          page.updateLink(nurse, event.target.value, link.active)
                        }
                      >
                        <option value="">
                          {physicians.length > 0
                            ? "Selecione um médico"
                            : "Nenhum usuário com papel Médica"}
                        </option>
                        {doctorSequence && !physicianIsAvailable && (
                          <option value={doctorSequence}>
                            {doctor?.name || link.doctorName || "Médico fora da equipe"}{" "}
                            (indisponível)
                          </option>
                        )}
                        {physicians.map((physician) => (
                          <option key={physician.code} value={physician.code}>
                            {physician.name}
                            {!physician.active ? " (desabilitado na aba Funções)" : ""}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <label className="interchange-doctors-active-control">
                        <input
                          type="checkbox"
                          checked={link.active}
                          disabled={
                            rowBusy ||
                            teamLoading ||
                            !doctorSequence ||
                            (!physicianIsAvailable && !link.active)
                          }
                          aria-label={`Habilitar vínculo de ${nurse.name}`}
                          onChange={(event) => {
                            const nextDoctorSequence =
                              !event.target.checked && !physicianIsAvailable ? "" : doctorSequence;
                            page.updateLink(nurse, nextDoctorSequence, event.target.checked);
                          }}
                        />
                        {link.active ? "Habilitado" : "Desabilitado"}
                      </label>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default InterchangeNursePhysicianTab;
