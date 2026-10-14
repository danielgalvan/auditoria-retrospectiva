import CatalogFilterPreferenceFeedback from "../../components/catalogs/CatalogFilterPreferenceFeedback";
import "../../components/shared/adminCatalog/AdminCatalogShared.css";
import "../profileAuditors/ProfileAuditorsPage.css";
import { PROFILE_AUDITOR_ROLE_OPTIONS } from "../profileAuditors/profileAuditorOptions";
import { useUserAuditorsPage } from "./useUserAuditorsPage";

function UserAuditorsPage() {
  const page = useUserAuditorsPage();

  return (
    <section className="card-container profile-auditors-page">
      <div className="profile-auditors-header">
        <h2>Papéis por usuário</h2>
      </div>

      <div className="profile-auditors-toolbar">
        <div className="profile-auditors-filters">
          <label className="profile-auditors-filter is-search">
            <span>Filtrar usuários</span>
            <input
              type="search"
              value={page.filter}
              onChange={(event) => page.setFilter(event.target.value)}
              placeholder="Nome ou usuário"
            />
          </label>
          <label className="profile-auditors-filter">
            <span>Papel</span>
            <select
              aria-label="Filtrar usuários por papel"
              value={page.roleFilter}
              onChange={(event) => page.setRoleFilter(event.target.value)}
            >
              <option value="all">Todos</option>
              <option value="none">Sem papel</option>
              {PROFILE_AUDITOR_ROLE_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="profile-auditors-actions" role="toolbar" aria-label="Ações dos usuários">
          <label className="profile-auditors-role-control">
            <span>Papel para os selecionados</span>
            <select
              aria-label="Papel para os usuários selecionados"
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
          <button
            className="profile-auditors-button is-danger"
            type="button"
            disabled={page.usersWithRoleSelected.length === 0 || page.busy}
            onClick={page.clearRoleFromSelected}
          >
            Remover papel
          </button>
        </div>
      </div>

      <CatalogFilterPreferenceFeedback
        className="profile-auditors-message"
        loadError={page.filterPreferenceLoadError}
        saveError={page.filterPreferenceSaveError}
        isSaving={page.filterPreferenceSaving}
        onRetryLoad={page.retryFilterLoad}
        onRetrySave={page.retryFilterSave}
      />

      {page.error && (
        <div className="profile-auditors-message is-error" role="alert">
          <span>{page.error}</span>
          <button type="button" disabled={page.busy} onClick={page.loadUsers}>
            Tentar novamente
          </button>
        </div>
      )}
      {page.feedback && (
        <p className="profile-auditors-message is-success" role="status">
          {page.feedback}
        </p>
      )}

      {page.loading ? (
        <p className="profile-auditors-empty" role="status">
          Carregando usuários...
        </p>
      ) : page.visibleUsers.length === 0 ? (
        <p className="profile-auditors-empty">
          {page.users.length === 0
            ? "Nenhum usuário elegível foi encontrado para a função 1284."
            : "Nenhum usuário corresponde aos filtros informados."}
        </p>
      ) : (
        <div className="profile-auditors-table-container">
          <table className="profile-auditors-table">
            <thead>
              <tr>
                <th className="profile-auditor-selection-cell" scope="col">
                  <input
                    ref={(element) => {
                      if (element)
                        element.indeterminate =
                          page.someVisibleSelected && !page.allVisibleSelected;
                    }}
                    type="checkbox"
                    aria-label="Selecionar todos os usuários elegíveis filtrados"
                    checked={page.allVisibleSelected}
                    disabled={page.busy}
                    onChange={(event) => page.toggleVisibleUsers(event.target.checked)}
                  />
                </th>
                <th scope="col">Usuário</th>
                <th scope="col">Nome</th>
                <th scope="col">Papel</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {page.visibleUsers.map((user) => {
                const selected = page.selectedUsernames.includes(user.username);
                const roleName =
                  PROFILE_AUDITOR_ROLE_OPTIONS.find(([role]) => role === user.role)?.[1] ||
                  "Nenhum";
                const statusLabel = user.eligible
                  ? user.role
                    ? "Configurado"
                    : "Sem papel"
                  : "Indisponível";
                const statusClass = user.eligible && user.role ? "is-active" : "is-unavailable";
                return (
                  <tr key={user.username} className={selected ? "is-selected" : ""}>
                    <td className="profile-auditor-selection-cell">
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${user.name} (${user.username})`}
                        checked={selected}
                        disabled={page.busy}
                        onChange={() => page.toggleUser(user.username)}
                      />
                    </td>
                    <td>{user.username}</td>
                    <td>{user.name}</td>
                    <td>{roleName}</td>
                    <td>
                      <span className={`profile-auditor-status ${statusClass}`}>{statusLabel}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default UserAuditorsPage;
