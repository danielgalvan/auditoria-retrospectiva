import { useAuthenticatedSessionValue } from "../../utils/authenticatedSession";
import useAuditColumnPreferenceActions from "../../hooks/useAuditColumnPreferenceActions";
import "./AuditColumnPreferenceControls.css";

const LOAD_SOURCES = [
  { value: "auto", label: "Automática (usuário → perfil → área → padrão)" },
  { value: "user", label: "Usuário" },
  { value: "profile", label: "Perfil atual" },
  { value: "area", label: "Área do perfil" },
  { value: "system", label: "Padrão do sistema" },
];

const TARGET_SCOPES = [
  { value: "user", label: "Meu usuário" },
  { value: "profile", label: "Perfil atual" },
  { value: "area", label: "Área do perfil" },
];

function getOriginLabel(source) {
  return (
    {
      user: "Usuário",
      profile: "Perfil atual",
      area: "Área do perfil",
      system: "Padrão do sistema",
    }[source] || "Padrão do sistema"
  );
}

function AuditColumnPreferenceControls({
  origin,
  initialError = "",
  getPreference,
  getLayout,
  onPreferenceActivated,
  preferenceType = "layout",
  preferenceLabel = "colunas",
  normalizePreference,
  getDefaultPreference,
}) {
  const actions = useAuditColumnPreferenceActions({
    origin,
    getPreference,
    getLayout,
    onPreferenceActivated,
    preferenceType,
    preferenceLabel,
    normalizePreference,
    getDefaultPreference,
  });
  const profileCode = useAuthenticatedSessionValue("profileCode", "");
  const profileName = useAuthenticatedSessionValue("profileName", "perfil atual");
  const profileRoleName = useAuthenticatedSessionValue("profileRoleName", "");
  const hasProfile = Boolean(profileCode);
  const hasArea = ["Gestão", "Enfermagem", "Médica"].includes(profileRoleName);

  return (
    <section
      className="audit-column-preference-controls"
      aria-label={`Preferências de ${preferenceLabel}`}
    >
      <p className="audit-column-preference-origin" role="status">
        Origem carregada: <strong>{getOriginLabel(actions.currentOrigin?.source)}</strong>
        {actions.currentOrigin?.updatedBy && (
          <span> — última alteração por {actions.currentOrigin.updatedBy}</span>
        )}
      </p>

      {actions.error && (
        <p className="audit-column-preference-message is-error" role="alert">
          {actions.error}
        </p>
      )}
      {!actions.error && initialError && (
        <p className="audit-column-preference-message is-error" role="alert">
          {initialError}
        </p>
      )}
      {actions.notice && (
        <p className="audit-column-preference-message" role="status">
          {actions.notice}
        </p>
      )}

      <div className="audit-column-preference-actions">
        <label>
          Carregar de
          <select
            aria-label="Carregar preferência de"
            value={actions.loadSource}
            onChange={(event) => actions.setLoadSource(event.target.value)}
            disabled={actions.isBusy}
          >
            {LOAD_SOURCES.map(({ value, label }) => (
              <option
                key={value}
                value={value}
                disabled={(value === "profile" && !hasProfile) || (value === "area" && !hasArea)}
              >
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={actions.loadPreference} disabled={actions.isBusy}>
          {actions.loadSource === "system" ? "Carregar padrão" : "Carregar preferência"}
        </button>

        <label>
          Salvar/excluir em
          <select
            aria-label="Destino da preferência"
            value={actions.targetScope}
            onChange={(event) => actions.setTargetScope(event.target.value)}
            disabled={actions.isBusy}
          >
            {TARGET_SCOPES.map(({ value, label }) => (
              <option
                key={value}
                value={value}
                disabled={(value === "profile" && !hasProfile) || (value === "area" && !hasArea)}
              >
                {value === "profile"
                  ? `${label} — ${profileName}`
                  : value === "area"
                    ? `${label} — ${profileRoleName}`
                    : label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={actions.savePreference} disabled={actions.isBusy}>
          Salvar preferência
        </button>
        <button
          type="button"
          className="audit-column-preference-delete"
          onClick={actions.requestDeletePreference}
          disabled={actions.isBusy}
        >
          Excluir configuração
        </button>
      </div>

      {(actions.targetScope === "profile" || actions.targetScope === "area") && (
        <p className="audit-column-preference-shared-note">
          Esta configuração é compartilhada com outras pessoas do mesmo{" "}
          {actions.targetScope === "profile" ? "perfil" : "papel"}.
        </p>
      )}

      {actions.confirmation && (
        <div
          className="audit-column-preference-confirmation"
          role="alertdialog"
          aria-label="Confirmar alteração compartilhada"
        >
          <p>{actions.getConfirmationMessage()}</p>
          <div>
            <button
              type="button"
              className="secondary"
              onClick={actions.cancelConfirmation}
              disabled={actions.isBusy}
            >
              Cancelar
            </button>
            <button type="button" onClick={actions.confirmAction} disabled={actions.isBusy}>
              {actions.isBusy ? "Processando..." : actions.getConfirmationLabel()}
            </button>
          </div>
        </div>
      )}

      {actions.loadSource === "system" && (
        <p className="audit-column-preference-system-note">
          Carregar o padrão de {preferenceLabel} altera apenas a visualização atual; nenhuma
          configuração salva será excluída.
        </p>
      )}
    </section>
  );
}

export default AuditColumnPreferenceControls;
