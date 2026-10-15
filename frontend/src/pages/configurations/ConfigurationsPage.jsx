import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import "./ConfigurationsPage.css";

function ConfigurationsPage() {
  const {
    showAuditValues,
    discountQuantityInput = "discounted",
    showProfileSwitcher = true,
    loading,
    saving,
    error,
    updateShowAuditValues,
    updateDiscountQuantityInput,
    updateShowProfileSwitcher,
  } = useInterfaceConfiguration();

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
        <div className="interface-configuration-options">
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
          </label>

          <label className="interface-configuration-option interface-configuration-option--select">
            <span>
              <strong>Quantidade informada na glosa</strong>
              <small>Escolha qual quantidade será preenchida; a outra será calculada.</small>
            </span>
            <select
              aria-label="Quantidade informada na glosa"
              value={discountQuantityInput}
              disabled={saving}
              onChange={(event) => updateDiscountQuantityInput(event.target.value)}
            >
              <option value="discounted">Quantidade glosada</option>
              <option value="released">Quantidade liberada</option>
            </select>
          </label>

          <label className="interface-configuration-option">
            <input
              type="checkbox"
              checked={showProfileSwitcher}
              disabled={saving}
              onChange={(event) => updateShowProfileSwitcher(event.target.checked)}
            />
            <span>
              <strong>Permite Configurar Perfil</strong>
              <small>
                Controla a exibição da aba “Perfis” em Cadastros e do acesso “Trocar Perfil” no menu
                lateral.
              </small>
            </span>
          </label>
          {saving && <span role="status">Salvando...</span>}
        </div>
      )}
    </section>
  );
}

export default ConfigurationsPage;
