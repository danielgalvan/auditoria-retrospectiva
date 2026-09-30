import ProfileAuditorsTable from "./ProfileAuditorsTable";
import ProfileAuditorsToolbar from "./ProfileAuditorsToolbar";
import ProfileRoleDeleteDialog from "./ProfileRoleDeleteDialog";
import { useProfileAuditorsPage } from "./useProfileAuditorsPage";
import "./ProfileAuditorsPage.css";

function ProfileAuditorsPage() {
  const page = useProfileAuditorsPage();

  return (
    <section className="card-container profile-auditors-page">
      <div className="profile-auditors-header">
        <h2>Perfis de auditoria</h2>
      </div>
      <ProfileAuditorsToolbar page={page} />
      {page.filterPreferenceLoadError && (
        <div className="profile-auditors-message is-error" role="alert">
          <span>
            Não foi possível restaurar os filtros salvos: {page.filterPreferenceLoadError}
          </span>
          <button type="button" onClick={page.retryFilterLoad}>
            Tentar restaurar
          </button>
        </div>
      )}
      {page.filterPreferenceSaveError && (
        <div className="profile-auditors-message is-error" role="alert">
          <span>Não foi possível salvar os filtros: {page.filterPreferenceSaveError}</span>
          <button type="button" onClick={page.retryFilterSave}>
            Tentar novamente
          </button>
        </div>
      )}
      {page.filterPreferenceSaving && (
        <p className="profile-auditors-message is-saving" role="status">
          Salvando filtros…
        </p>
      )}
      {page.error && (
        <div className="profile-auditors-message is-error" role="alert">
          <span>{page.error}</span>
          <button type="button" disabled={page.busy} onClick={page.refreshProfiles}>
            Tentar novamente
          </button>
        </div>
      )}
      {page.feedback && (
        <p className="profile-auditors-message is-success" role="status">
          {page.feedback}
        </p>
      )}
      <ProfileAuditorsTable page={page} />
      <ProfileRoleDeleteDialog
        profile={page.profileToDelete}
        busy={page.busy}
        onClose={() => page.setProfileToDelete(null)}
        onConfirm={page.confirmDelete}
      />
    </section>
  );
}

export default ProfileAuditorsPage;
