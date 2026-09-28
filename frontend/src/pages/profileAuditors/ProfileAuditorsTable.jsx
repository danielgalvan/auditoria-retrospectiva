import { PROFILE_AUDITOR_ROLE_OPTIONS } from "./profileAuditorOptions";

function profileStatusLabel(profile) {
  return {
    active: ["Configurado", "is-active"],
    inactive: ["Inativo", "is-inactive"],
    unconfigured: ["Não configurado", ""],
    unavailable: ["Indisponível no Tasy", "is-unavailable"],
  }[profile.status];
}

function ProfileAuditorsTable({ page }) {
  if (page.loading) {
    return (
      <p className="profile-auditors-empty" role="status">
        Carregando perfis...
      </p>
    );
  }

  if (page.visibleProfiles.length === 0) {
    return (
      <p className="profile-auditors-empty">
        {page.profiles.length === 0
          ? "Nenhum perfil elegível foi encontrado no Tasy para a função 1284."
          : "Nenhum perfil corresponde aos filtros informados."}
      </p>
    );
  }

  return (
    <div className="profile-auditors-table-container">
      <table className="profile-auditors-table">
        <thead>
          <tr>
            <th className="profile-auditor-selection-cell" scope="col">
              <input
                ref={(element) => {
                  if (element)
                    element.indeterminate = page.someVisibleSelected && !page.allVisibleSelected;
                }}
                type="checkbox"
                aria-label="Selecionar todos os perfis elegíveis filtrados"
                checked={page.allVisibleSelected}
                disabled={page.busy}
                onChange={(event) => page.toggleVisibleProfiles(event.target.checked)}
              />
            </th>
            <th scope="col">Perfil</th>
            <th scope="col">Código</th>
            <th scope="col">Papel</th>
            <th scope="col">Situação</th>
          </tr>
        </thead>
        <tbody>
          {page.visibleProfiles.map((profile) => {
            const selected = page.selectedProfileCodes.includes(profile.profileCode);
            const [statusLabel, statusClass] = profileStatusLabel(profile);
            const roleName =
              PROFILE_AUDITOR_ROLE_OPTIONS.find(([role]) => role === profile.role)?.[1] || "Nenhum";
            return (
              <tr
                key={profile.profileCode}
                className={selected ? "is-selected" : ""}
                aria-selected={selected}
              >
                <td className="profile-auditor-selection-cell">
                  <input
                    type="checkbox"
                    aria-label={`Selecionar ${profile.description}`}
                    checked={selected}
                    disabled={page.busy}
                    onChange={() => page.toggleProfile(profile.profileCode)}
                  />
                </td>
                <td>{profile.description}</td>
                <td>{profile.profileCode}</td>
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
  );
}

export default ProfileAuditorsTable;
