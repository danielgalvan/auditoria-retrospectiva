import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAvailableConnections, login } from "../../services/auth/authService";
import { saveAuthenticatedSession } from "../../utils/authenticatedSession";

import "./Login.css";

function Login() {
  const navigate = useNavigate();

  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [connections, setConnections] = useState([]);
  const [connection, setConnection] = useState("");
  const [isLoadingConnections, setIsLoadingConnections] = useState(true);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isActive = true;

    getAvailableConnections()
      .then((configuredConnections) => {
        if (!isActive) return;
        const available = Array.isArray(configuredConnections) ? configuredConnections : [];
        setConnections(available);
        setConnection(available[0]?.id || "");
      })
      .catch(() => {
        if (isActive) setError("Não foi possível carregar as conexões configuradas.");
      })
      .finally(() => {
        if (isActive) setIsLoadingConnections(false);
      });

    return () => {
      isActive = false;
    };
  }, []);

  async function handleLogin(event) {
    event.preventDefault();
    if (isLoadingConnections || !connection) return;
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
      navigate(session.role_setup_bootstrap ? "/cadastros/equipe-usuarios" : "/");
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

          {connections.length > 1 && (
            <div className="login-field">
              <label htmlFor="connection">Conexão</label>
              <select
                id="connection"
                value={connection}
                onChange={(event) => setConnection(event.target.value)}
                autoComplete="off"
                required
              >
                {connections.map((configuredConnection) => (
                  <option key={configuredConnection.id} value={configuredConnection.id}>
                    {configuredConnection.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isLoadingConnections && connections.length === 0 && !error && (
            <p className="login-error" role="alert">
              Nenhuma conexão Tasy está configurada.
            </p>
          )}

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isLoadingConnections || connections.length === 0}
          >
            {isSubmitting ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;
