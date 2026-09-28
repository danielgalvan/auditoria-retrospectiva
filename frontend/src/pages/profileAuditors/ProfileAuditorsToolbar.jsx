import {
  PROFILE_AUDITOR_ROLE_OPTIONS,
  PROFILE_AUDITOR_STATUS_OPTIONS,
} from "./profileAuditorOptions";

function ProfileAuditorsToolbar({ page }) {
  const { selectedProfile } = page;

  return (
    <div className="profile-auditors-toolbar">
      <div className="profile-auditors-filters">
        <label className="profile-auditors-filter is-search">
          <span>Filtrar</span>
          <input
            type="search"
            value={page.filter}
            onChange={(event) => page.setFilter(event.target.value)}
            placeholder="Descrição ou código"
          />
        </label>
        <label className="profile-auditors-filter">
          <span>Situação</span>
          <select
            aria-label="Filtrar perfis por situação"
            value={page.statusFilter}
            onChange={(event) => page.setStatusFilter(event.target.value)}
          >
            {PROFILE_AUDITOR_STATUS_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="profile-auditors-filter">
          <span>Papel</span>
          <select
            aria-label="Filtrar perfis por papel"
            value={page.roleFilter}
            onChange={(event) => page.setRoleFilter(event.target.value)}
          >
            <option value="all">Todos</option>
            <option value="none">Nenhum</option>
            {PROFILE_AUDITOR_ROLE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="profile-auditors-actions" role="toolbar" aria-label="Ações dos perfis">
        <label className="profile-auditors-role-control">
          <span>Papel para os selecionados</span>
          <select
            aria-label="Papel para os perfis selecionados"
            value={page.bulkRole}
            disabled={page.busy}
            onChange={(event) => page.setBulkRole(event.target.value)}
          >
            <option value="">Selecione</option>
            {PROFILE_AUDITOR_ROLE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="profile-auditors-button is-primary"
          type="button"
          disabled={!page.bulkRole || !page.canApplyRole || page.busy}
          onClick={page.applyRoleToSelected}
        >
          {page.busy ? "Salvando..." : "Aplicar papel"}
        </button>
        {selectedProfile?.status === "active" && (
          <button
            className="profile-auditors-button"
            type="button"
            disabled={page.busy}
            onClick={() => page.changeSelectedStatus(false)}
          >
            Inativar
          </button>
        )}
        {selectedProfile?.status === "inactive" && (
          <button
            className="profile-auditors-button"
            type="button"
            disabled={page.busy}
            onClick={() => page.changeSelectedStatus(true)}
          >
            Reativar
          </button>
        )}
        {selectedProfile && selectedProfile.configurationStatus && (
          <button
            className="profile-auditors-button is-danger"
            type="button"
            disabled={page.busy}
            onClick={() => page.setProfileToDelete(selectedProfile)}
          >
            Excluir
          </button>
        )}
      </div>
    </div>
  );
}

export default ProfileAuditorsToolbar;
