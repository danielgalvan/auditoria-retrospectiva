function ProfileRoleDeleteDialog({ profile, busy, onClose, onConfirm }) {
  if (!profile) return null;

  return (
    <div className="profile-auditors-dialog-backdrop" role="presentation">
      <section
        className="profile-auditors-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="profile-delete-title"
      >
        <h2 id="profile-delete-title">Excluir configuração do perfil?</h2>
        <p>
          A configuração de “{profile.description}” será removida da interface. O cadastro do Tasy
          não será alterado.
        </p>
        <div className="profile-auditors-dialog-actions">
          <button type="button" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button className="is-danger" type="button" disabled={busy} onClick={onConfirm}>
            {busy ? "Excluindo..." : "Excluir configuração"}
          </button>
        </div>
      </section>
    </div>
  );
}

export default ProfileRoleDeleteDialog;
