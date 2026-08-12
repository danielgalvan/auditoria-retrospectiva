import { useNavigate } from "react-router-dom";

import "./Header.css";

function Header() {
  const navigate = useNavigate();

  function handleLogout() {
    sessionStorage.removeItem("connection");

    navigate("/login");
  }

  return (
    <header className="header">
      <div className="header-title">
        Auditoria Técnica
      </div>

      <div className="header-user">
        <span>Dr. Auditor Teste</span>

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