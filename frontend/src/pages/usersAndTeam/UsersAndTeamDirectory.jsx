import { USER_AUDITOR_ROLE_OPTIONS } from "../profileAuditors/profileAuditorOptions";

function getRoleName(role, options) {
  return options.find(([value, label]) => value === role || label === role)?.[1] || "Sem papel";
}

function RoleOptions({ options }) {
  return options.map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

function UsersAndTeamDirectory({ page }) {
  return (
    <>
      <div className="users-team-toolbar">
        <div className="users-team-filters" role="group" aria-label="Filtros de usuários e equipe">
          <label>
            <span>Nome ou usuário</span>
            <input
              type="search"
              value={page.filter}
              onChange={(event) => page.setFilter(event.target.value)}
              placeholder="Filtrar nome ou usuário"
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
              <RoleOptions options={USER_AUDITOR_ROLE_OPTIONS} />
            </select>
          </label>
          <label>
            <span>Vínculos no Tasy</span>
            <select
              aria-label="Filtrar vínculos no Tasy"
              value={page.tasyLinkFilter}
              onChange={(event) => page.setTasyLinkFilter(event.target.value)}
            >
              <option value="all" hidden>
                Todos
              </option>
              <option value="both">Função e vínculo</option>
              <option value="function">Somente função</option>
              <option value="team">Somente vínculo</option>
              <option value="none">Sem vínculo no Tasy</option>
            </select>
          </label>
          {page.tasyLinkFilter !== "all" && (
            <button
              className="users-team-clear-link-filter"
              type="button"
              aria-label="Limpar filtro de vínculo Tasy"
              onClick={() => page.setTasyLinkFilter("all")}
            >
              Limpar
            </button>
          )}
        </div>

        <div className="users-team-bulk-actions" role="toolbar" aria-label="Ações em lote">
          <span className="users-team-selection-count">
            <strong>{page.selectedRows.length}</strong>
            <span>{page.selectedRows.length === 1 ? "selecionado" : "selecionados"}</span>
          </span>
          <div className="users-team-bulk-group" aria-label="Papel dos usuários">
            <label>
              <span>Papel para os selecionados</span>
              <select
                aria-label="Papel para os selecionados"
                value={page.bulkRole}
                disabled={page.busy}
                onChange={(event) => page.setBulkRole(event.target.value)}
              >
                <option value="">Selecione</option>
                <RoleOptions options={USER_AUDITOR_ROLE_OPTIONS} />
              </select>
            </label>
            <button
              type="button"
              disabled={!page.bulkRole || page.selectedInterfaceUsers.length === 0 || page.busy}
              onClick={page.applyRole}
            >
              Aplicar papel
            </button>
            <button
              className="users-team-remove-button"
              type="button"
              disabled={page.selectedInterfaceUsersWithRole.length === 0 || page.busy}
              onClick={page.removeInterfaceRole}
            >
              Remover papel
            </button>
          </div>
        </div>
      </div>

      {page.loading ? (
        <p className="users-team-empty" role="status">
          Carregando usuários e equipe...
        </p>
      ) : page.visibleRows.length === 0 ? (
        <p className="users-team-empty">
          {page.rows.length === 0
            ? "Nenhum usuário elegível foi encontrado."
            : "Nenhum usuário corresponde aos filtros informados."}
        </p>
      ) : (
        <div className="users-team-table-container">
          <table className="users-team-table">
            <thead>
              <tr>
                <th className="users-team-selection-cell" scope="col">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todos os usuários filtrados"
                    checked={page.allVisibleSelected}
                    ref={(element) => {
                      if (element) {
                        element.indeterminate =
                          page.someVisibleSelected && !page.allVisibleSelected;
                      }
                    }}
                    disabled={page.busy || page.visibleRows.length === 0}
                    onChange={(event) => page.toggleVisibleRows(event.target.checked)}
                  />
                </th>
                <th scope="col">Nome</th>
                <th scope="col">Usuário</th>
                <th scope="col">Papel</th>
                <th scope="col">Vínculos no Tasy</th>
              </tr>
            </thead>
            <tbody>
              {page.visibleRows.map(({ key, name, username, interfaceUser }) => {
                const selected = page.selectedKeys.includes(key);
                const functionEligible = Boolean(
                  interfaceUser?.functionEligible ?? interfaceUser?.eligible,
                );
                const isTeamMember = Boolean(interfaceUser?.teamMember);
                return (
                  <tr key={key} className={selected ? "is-selected" : ""}>
                    <td className="users-team-selection-cell">
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${name}${username ? ` (${username})` : ""}`}
                        checked={selected}
                        disabled={page.busy}
                        onChange={() => page.toggleRow(key)}
                      />
                    </td>
                    <td>{name}</td>
                    <td>{username || "—"}</td>
                    <td>
                      {interfaceUser
                        ? getRoleName(interfaceUser.role, USER_AUDITOR_ROLE_OPTIONS)
                        : "Não cadastrado"}
                    </td>
                    <td>
                      <div className="users-team-source-status">
                        <span
                          className={`users-team-status ${functionEligible ? "is-active" : "is-unavailable"}`}
                        >
                          Função 1284: {functionEligible ? "liberada" : "pendente"}
                        </span>
                        <span
                          className={`users-team-status ${isTeamMember ? "is-active" : "is-unavailable"}`}
                        >
                          Grupo: {isTeamMember ? "vinculado" : "sem vínculo"}
                        </span>
                      </div>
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

export default UsersAndTeamDirectory;
