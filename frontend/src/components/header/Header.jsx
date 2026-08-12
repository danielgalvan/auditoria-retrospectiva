import './Header.css';

function Header() {
  return (
    <header className="header">
      <div className="header-title">
        Auditoria Técnica
      </div>

      <div className="header-user">
        <span>Dr. Auditor Teste</span>

        <span>{new Date().toLocaleString()}</span>

        <button className="logout-button">
          Sair
        </button>
      </div>
    </header>
  );
}

export default Header;