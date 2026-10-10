import CatalogFilterPreferenceFeedback from "../../components/catalogs/CatalogFilterPreferenceFeedback";
import "../../components/shared/adminCatalog/AdminCatalogShared.css";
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
