import { useEffect, useState } from "react";

import { getAuditDiscountReasons } from "../../services/audit/discounts/auditDiscountReasonsService";
import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import "./ConfigurationsPage.css";

function ConfigurationsPage() {
  const {
    showAuditValues,
    discountQuantityInput = "discounted",
    defaultReleaseMotiveId = "",
    showProfileSwitcher = true,
    loading,
    saving,
    error,
    updateShowAuditValues,
    updateDiscountQuantityInput,
    updateDefaultReleaseMotiveId,
    updateShowProfileSwitcher,
  } = useInterfaceConfiguration();
  const [releaseMotives, setReleaseMotives] = useState([]);
  const [releaseMotivesLoading, setReleaseMotivesLoading] = useState(true);
  const [releaseMotivesError, setReleaseMotivesError] = useState("");

  useEffect(() => {
    let active = true;
    getAuditDiscountReasons("S")
      .then((motives) => {
        if (active) setReleaseMotives(motives);
      })
      .catch(() => {
        if (active) setReleaseMotivesError("Não foi possível carregar os motivos de liberação.");
      })
      .finally(() => {
        if (active) setReleaseMotivesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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

          {discountQuantityInput === "discounted" && (
            <label className="interface-configuration-option interface-configuration-option--select">
              <span>
                <strong>Motivo padrão de liberação</strong>
                <small>
                  Usado ao desfazer a glosa e liberar o item por completo. Selecione um motivo
                  habilitado na aba “Motivos para Liberação”.
                </small>
              </span>
              <select
                aria-label="Motivo padrão de liberação"
                value={defaultReleaseMotiveId}
                disabled={saving || releaseMotivesLoading || !releaseMotives.length}
                onChange={(event) => updateDefaultReleaseMotiveId(event.target.value)}
              >
                <option value="">Selecione o motivo</option>
                {releaseMotives.map((motive) => (
                  <option key={motive.id} value={motive.id}>
                    {motive.description}
                  </option>
                ))}
              </select>
              {releaseMotivesLoading && (
                <small role="status">Carregando motivos de liberação...</small>
              )}
              {!releaseMotivesLoading && !releaseMotivesError && !releaseMotives.length && (
                <small role="status">
                  Nenhum motivo de liberação ativo para esta conexão. Os motivos ativos em “Motivos
                  de Glosa” são de outra categoria.
                </small>
              )}
              {releaseMotivesError && <small role="alert">{releaseMotivesError}</small>}
            </label>
          )}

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
