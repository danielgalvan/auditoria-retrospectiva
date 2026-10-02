import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { logout } from "../../services/authService";
import { getAvailableUserProfiles } from "../../services/profileSwitcherService";
import {
  AUTHENTICATED_PROFILE_CHANGED_EVENT,
  clearAuthenticatedSession,
} from "../../utils/authenticatedSession";

import "./Header.css";

function Header({ mobileNavOpen = false, onMenuToggle = () => {} }) {
  const navigate = useNavigate();
  const loggedUser = sessionStorage.getItem("loggedUser") || "Dr. Auditor Teste";
  const establishmentName =
    sessionStorage.getItem("establishmentName") || "Estabelecimento não informado";
  const [profileName, setProfileName] = useState(
    () => sessionStorage.getItem("profileName") || "Perfil não informado",
  );
  const [profileRoleName, setProfileRoleName] = useState(
    () => sessionStorage.getItem("profileRoleName") || "",
  );

  useEffect(() => {
    const updateProfileName = () => {
      setProfileName(sessionStorage.getItem("profileName") || "Perfil não informado");
      setProfileRoleName(sessionStorage.getItem("profileRoleName") || "");
    };
    window.addEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, updateProfileName);

    const requestedProfileCode = sessionStorage.getItem("profileCode");
    if (requestedProfileCode && !sessionStorage.getItem("profileRoleName")) {
      getAvailableUserProfiles()
        .then((result) => {
          if (sessionStorage.getItem("profileCode") !== requestedProfileCode) return;
          const currentProfile = result.profiles?.find(
            (profile) => String(profile.profileCode) === requestedProfileCode,
          );
          const roleName = currentProfile?.roleName || "";
          sessionStorage.setItem("profileRoleName", roleName);
          setProfileRoleName(roleName);
        })
        .catch(() => {
          // A identificação do perfil continua disponível mesmo se a consulta falhar.
        });
    }

    return () => window.removeEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, updateProfileName);
  }, []);

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      console.error("Erro ao encerrar sessão:", error);
    }
    clearAuthenticatedSession();

    navigate("/login");
  }

  const fullProfileDescription = profileRoleName
    ? `${profileName} — ${profileRoleName}`
    : profileName;
  const profileRoleClass =
    {
      Gestão: "is-management",
      Enfermagem: "is-nursing",
      Médica: "is-medical",
    }[profileRoleName] || "";

  return (
    <header className="header">
      <button
        className="header-menu-toggle"
        type="button"
        aria-label={mobileNavOpen ? "Fechar menu" : "Abrir menu"}
        aria-expanded={mobileNavOpen}
        aria-controls="primary-sidebar"
        onClick={onMenuToggle}
      >
        <span aria-hidden="true">☰</span>
      </button>
      <div className="header-brand">
        <span className="header-title">Auditoria Técnica</span>
        <span className="header-logged-user">{loggedUser}</span>
      </div>

      <div className="header-user">
        <span className="header-establishment">
          <strong>Estabelecimento:</strong> {establishmentName}
        </span>

        <span
          className="header-profile"
          title={`Perfil: ${fullProfileDescription}`}
          aria-label={`Perfil: ${fullProfileDescription}`}
        >
          <strong>Perfil:</strong>
          <span className="header-profile-name">{profileName}</span>
          {profileRoleName && (
            <span className={`header-profile-role ${profileRoleClass}`}>{profileRoleName}</span>
          )}
        </span>

        <span className="header-date-time">{formatHeaderDateTime(new Date())}</span>

        <button className="logout-button" type="button" onClick={handleLogout}>
          Sair
        </button>
      </div>
    </header>
  );
}

export default Header;

function formatHeaderDateTime(value) {
  const date = value.toLocaleDateString("pt-BR");
  const time = value.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return `${date} ${time}`;
}
