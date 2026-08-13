import { useNavigate } from "react-router-dom";
import "./ErrorPage.css";

function ErrorPage() {
  const navigate = useNavigate();

  return (
    <div className="error-page">
      <div className="error-page-card">
        <div className="error-page-code">404</div>

        <h1>Oops!</h1>

        <p>
          A página que você está procurando não foi encontrada.
        </p>

        <div className="error-page-actions">
          <button
            type="button"
            className="error-page-button secondary"
            onClick={() => navigate(-1)}
          >
            ← Voltar à página anterior
          </button>

          <button
            type="button"
            className="error-page-button primary"
            onClick={() => navigate("/")}
          >
            Ir para o início
          </button>
        </div>
      </div>
    </div>
  );
}

export default ErrorPage;