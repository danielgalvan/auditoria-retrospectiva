import { useNavigate } from "react-router-dom";
import { logout } from "../../services/authService";

import "./Header.css";

function Header() {
  const navigate = useNavigate();
  const loggedUser = sessionStorage.getItem("loggedUser") || "Dr. Auditor Teste";

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      console.error("Erro ao encerrar sessão:", error);
    }
    sessionStorage.removeItem("connection");
    sessionStorage.removeItem("loggedUser");
    sessionStorage.removeItem("database");
    sessionStorage.removeItem("tasyVersion");

    navigate("/login");
  }

  return (
    <header className="header">
      <div className="header-title">
        Auditoria Técnica
      </div>

      <div className="header-user">
        <span>{loggedUser}</span>

        <span>{new Date().toLocaleString()}</span>

        <button
          className="logout-button"
          type="button"
          onClick={handleLogout}
        >
          Sair
        </button>
      </div>
    </header>
  );
}

export default Header;
