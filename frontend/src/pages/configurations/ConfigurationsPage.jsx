import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import "./ConfigurationsPage.css";

function ConfigurationsPage() {
  const { showAuditValues, loading, saving, error, updateShowAuditValues } =
    useInterfaceConfiguration();

  return (
    <section className="interface-configurations">
      <h2>Configurações da interface</h2>
      {error && (
        <p className="interface-configurations-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Carregando configurações...</p>
      ) : (
        <label className="interface-configuration-option">
          <input
            type="checkbox"
            checked={showAuditValues}
            disabled={saving}
            onChange={(event) => updateShowAuditValues(event.target.checked)}
          />
          <span>
            <strong>Mostrar Valores na Auditoria</strong>
            <small>Controla a exibição dos valores monetários nas telas de auditoria.</small>
          </span>
          {saving && <span role="status">Salvando...</span>}
        </label>
      )}
    </section>
  );
}

export default ConfigurationsPage;
