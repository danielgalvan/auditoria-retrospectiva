import { useState } from "react";
import { useNavigate } from "react-router-dom";

import "./Login.css";

function Login() {
  const navigate = useNavigate();

  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [connection, setConnection] = useState("OPS");

  function handleLogin(event) {
    event.preventDefault();

    // Por enquanto não validamos usuário e senha.
    // A conexão é obrigatória.

    if (!connection) {
      return;
    }

    sessionStorage.setItem("connection", connection);
    sessionStorage.setItem("loggedUser", usuario.trim() || "Dr. Auditor Teste");

    navigate("/");
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h2>Auditoria Retrospectiva</h2>

        <form onSubmit={handleLogin}>
          <div className="login-field">
            <label htmlFor="usuario">Usuário</label>

            <input
              id="usuario"
              type="text"
              value={usuario}
              onChange={(event) => setUsuario(event.target.value)}
            />
          </div>

          <div className="login-field">
            <label htmlFor="senha">Senha</label>

            <input
              id="senha"
              type="password"
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
            />
          </div>

          <div className="login-field">
            <label htmlFor="connection">Conexão</label>

            <select
              id="connection"
              value={connection}
              onChange={(event) => setConnection(event.target.value)}
              required
            >
              <option value="OPS">OPS</option>
              <option value="OPS_Projetos">OPS Projetos</option>
            </select>
          </div>

          <button type="submit">
            Entrar
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;
