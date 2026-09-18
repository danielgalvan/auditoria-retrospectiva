import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "../../services/authService";
import { saveAuthenticatedSession } from "../../utils/authenticatedSession";

import "./Login.css";

function Login() {
  const navigate = useNavigate();

  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [connection, setConnection] = useState("OPS");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const session = await login({
        username: usuario,
        password: senha,
        connection,
        computerName: null,
        osUsername: null,
        scope: "WTASY",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        ipMachine: null,
      });
      saveAuthenticatedSession(session);
      navigate("/");
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h2>Auditoria Retrospectiva</h2>

        <form onSubmit={handleLogin} autoComplete="off">
          <div className="login-field">
            <label htmlFor="usuario">Usuário</label>

            <input
              id="usuario"
              type="text"
              value={usuario}
              onChange={(event) => setUsuario(event.target.value)}
              autoComplete="off"
              required
            />
          </div>

          <div className="login-field">
            <label htmlFor="senha">Senha</label>

            <input
              id="senha"
              type="password"
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
              autoComplete="off"
              required
            />
          </div>

          <div className="login-field">
            <label htmlFor="connection">Conexão</label>

            <select
              id="connection"
              value={connection}
              onChange={(event) => setConnection(event.target.value)}
              autoComplete="off"
              required
            >
              <option value="OPS">OPS</option>
              <option value="OPS_Projetos">OPS Projetos</option>
            </select>
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;
