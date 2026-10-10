import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  getAvailableUserProfiles,
  setCurrentUserProfile,
} from "../../services/admin/profiles/profileSwitcherService";
import { updateAuthenticatedProfile } from "../../utils/authenticatedSession";
import "./ProfileSwitcherPage.css";

function ProfileSwitcherPage() {
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState([]);
  const [currentProfileCode, setCurrentProfileCode] = useState(null);
  const [selectedProfileCode, setSelectedProfileCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAvailableUserProfiles()
      .then((result) => {
        if (!active) return;
        setProfiles(result.profiles || []);
        setCurrentProfileCode(result.currentProfileCode ?? null);
        const currentOption = result.profiles?.find(
          (profile) => profile.profileCode === result.currentProfileCode,
        );
        setSelectedProfileCode(currentOption ? String(currentOption.profileCode) : "");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Não foi possível carregar os perfis.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedProfile = profiles.find(
    (profile) => profile.profileCode === Number(selectedProfileCode),
  );

  async function handleSubmit(event) {
    event.preventDefault();
    if (!selectedProfile || selectedProfile.profileCode === currentProfileCode) return;

    setSaving(true);
    setError("");
    try {
      const updatedProfile = await setCurrentUserProfile(selectedProfile.profileCode);
      updateAuthenticatedProfile(updatedProfile);
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Não foi possível trocar o perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card-container profile-switcher-page">
      <header className="profile-switcher-header">
        <h1>Trocar Perfil</h1>
        <p>Selecione um dos perfis de auditoria liberados para o seu usuário no Tasy.</p>
      </header>

      {loading ? (
        <p role="status">Carregando perfis disponíveis...</p>
      ) : error && profiles.length === 0 ? (
        <p className="profile-switcher-error" role="alert">
          {error}
        </p>
      ) : profiles.length === 0 ? (
        <p role="status">Nenhum perfil de auditoria elegível está configurado para este usuário.</p>
      ) : (
        <form className="profile-switcher-form" onSubmit={handleSubmit}>
          <label htmlFor="profile-switcher-select">Perfil</label>
          <select
            id="profile-switcher-select"
            value={selectedProfileCode}
            onChange={(event) => setSelectedProfileCode(event.target.value)}
            disabled={saving}
          >
            <option value="">Selecione</option>
            {profiles.map((profile) => (
              <option key={profile.profileCode} value={profile.profileCode}>
                {profile.description} — {profile.roleName}
                {profile.profileCode === currentProfileCode ? " (atual)" : ""}
              </option>
            ))}
          </select>

          {selectedProfile && (
            <p className="profile-switcher-current" role="status">
              Papel configurado: <strong>{selectedProfile.roleName}</strong>
            </p>
          )}

          {error && (
            <p className="profile-switcher-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={
              saving || !selectedProfile || selectedProfile.profileCode === currentProfileCode
            }
          >
            {saving ? "Aplicando perfil..." : "Usar perfil"}
          </button>
        </form>
      )}
    </section>
  );
}

export default ProfileSwitcherPage;
