import { GROUP_AUDITOR_ROLE_OPTIONS } from "../groupClassifications/auditors/groupAuditorOptions";
import CatalogFilterPreferenceFeedback from "../../components/catalogs/CatalogFilterPreferenceFeedback";

function tasyStatusLabel(status) {
  if (status === "A") return "Ativo";
  if (status === "I") return "Inativo";
  return status || "—";
}

function InterchangeDoctorFunctionsPanel({ page, hidden }) {
  return (
    <div
      id="interchange-doctors-functions-panel"
      className="interchange-doctors-tab-panel"
      role="tabpanel"
      aria-labelledby="interchange-doctors-functions-tab"
      tabIndex={0}
      hidden={hidden}
    >
      <div className="interchange-doctors-filters" role="group" aria-label="Filtros da equipe">
        <label>
          <span>Nome</span>
          <input
            type="search"
            value={page.nameFilter}
            onChange={(event) => page.setNameFilter(event.target.value)}
            placeholder="Filtrar nome"
          />
        </label>
        <label>
          <span>Usuário</span>
          <input
            type="search"
            value={page.usernameFilter}
            onChange={(event) => page.setUsernameFilter(event.target.value)}
          />
        </label>
        <label>
          <span>Papel</span>
          <select
            aria-label="Filtrar por papel"
            value={page.roleFilter}
            onChange={(event) => page.setRoleFilter(event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="none">Sem papel</option>
            {GROUP_AUDITOR_ROLE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Situação no Tasy</span>
          <select
            aria-label="Filtrar por situação no Tasy"
            value={page.tasyStatusFilter}
            onChange={(event) => page.setTasyStatusFilter(event.target.value)}
          >
            <option value="all">Todas</option>
            <option value="A">Ativo</option>
            <option value="I">Inativo</option>
            <option value="other">Outras ou não informada</option>
          </select>
        </label>
        <label>
          <span>Habilitado</span>
          <select
            aria-label="Filtrar por habilitação"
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

      <div
        className="interchange-doctors-bulk-controls"
        role="toolbar"
        aria-label="Ações da equipe"
      >
        <label className="interchange-doctors-bulk-role">
          <span>Papel para os selecionados</span>
          <select
            aria-label="Papel para os usuários selecionados"
            value={page.bulkRole}
            disabled={page.busy || page.bulkBusy}
            onChange={(event) => page.setBulkRole(event.target.value)}
          >
            <option value="">Selecione</option>
            {GROUP_AUDITOR_ROLE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="interchange-doctors-apply-role"
          type="button"
          disabled={
            !page.bulkRole || page.selectedDoctorCodes.length === 0 || page.busy || page.bulkBusy
          }
          onClick={page.applyRoleToSelectedDoctors}
        >
          {page.bulkBusy ? "Aplicando..." : "Aplicar aos selecionados"}
        </button>
        {page.selectedDoctorCodes.length > 0 && (
          <span className="interchange-doctors-selection-count">
            {page.selectedDoctorCodes.length}{" "}
            {page.selectedDoctorCodes.length === 1 ? "selecionado" : "selecionados"}
          </span>
        )}
      </div>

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
          Carregando usuários...
        </p>
      ) : page.visibleDoctors.length === 0 ? (
        <p className="interchange-doctors-empty">
          {page.doctors.length === 0
            ? "Nenhum usuário elegível foi encontrado no Tasy."
            : "Nenhum usuário corresponde aos filtros."}
        </p>
      ) : (
        <div className="interchange-doctors-table-container">
          <table className="interchange-doctors-table">
            <thead>
              <tr>
                <th className="interchange-doctors-selection-cell" scope="col">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos os usuários filtrados"
                    checked={page.allVisibleDoctorsSelected}
                    ref={(element) => {
                      if (element) {
                        element.indeterminate =
                          page.someVisibleDoctorsSelected && !page.allVisibleDoctorsSelected;
                      }
                    }}
                    disabled={page.busy || page.bulkBusy || page.visibleDoctors.length === 0}
                    onChange={(event) => page.toggleVisibleDoctorSelection(event.target.checked)}
                  />
                </th>
                <th scope="col">Nome</th>
                <th scope="col">Usuário</th>
                <th scope="col">Papel</th>
                <th scope="col">Situação no Tasy</th>
                <th scope="col">Habilitado</th>
              </tr>
            </thead>
            <tbody>
              {page.visibleDoctors.map((doctor) => (
                <tr
                  key={doctor.code}
                  className={page.isDoctorSelected(doctor.code) ? "is-selected" : ""}
                  aria-selected={page.isDoctorSelected(doctor.code)}
                >
                  <td className="interchange-doctors-selection-cell">
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${doctor.name}`}
                      checked={page.isDoctorSelected(doctor.code)}
                      disabled={page.busy || page.bulkBusy}
                      onChange={() => page.toggleDoctorSelection(doctor.code)}
                    />
                  </td>
                  <td>{doctor.name}</td>
                  <td>{doctor.username || "—"}</td>
                  <td>{doctor.role || "—"}</td>
                  <td>{tasyStatusLabel(doctor.tasyStatus)}</td>
                  <td>
                    <label className="interchange-doctors-active-control">
                      <input
                        type="checkbox"
                        checked={doctor.active}
                        disabled={page.busy || page.bulkBusy}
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
    </div>
  );
}

export default InterchangeDoctorFunctionsPanel;
