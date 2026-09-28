import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { logout } from "../../services/authService";
import {
  AUTHENTICATED_PROFILE_CHANGED_EVENT,
  clearAuthenticatedSession,
} from "../../utils/authenticatedSession";

import "./Header.css";

function Header() {
  const navigate = useNavigate();
  const loggedUser = sessionStorage.getItem("loggedUser") || "Dr. Auditor Teste";
  const establishmentName =
    sessionStorage.getItem("establishmentName") || "Estabelecimento não informado";
  const [profileName, setProfileName] = useState(
    () => sessionStorage.getItem("profileName") || "Perfil não informado",
  );

  useEffect(() => {
    const updateProfileName = () => {
      setProfileName(sessionStorage.getItem("profileName") || "Perfil não informado");
    };
    window.addEventListener(AUTHENTICATED_PROFILE_CHANGED_EVENT, updateProfileName);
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

  return (
    <header className="header">
      <div className="header-brand">
        <span className="header-title">Auditoria Técnica</span>
        <span className="header-logged-user">{loggedUser}</span>
      </div>

      <div className="header-user">
        <span className="header-establishment">
          <strong>Estabelecimento:</strong> {establishmentName}
        </span>

        <span className="header-profile">
          <strong>Perfil:</strong> {profileName}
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
