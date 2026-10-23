import { useEffect, useState } from "react";

import { getAuditDiscountReasons } from "../../services/audit/discounts/auditDiscountReasonsService";
import { getHonorariaRevenueGroups } from "../../services/admin/configurations/interfaceConfigurationService";
import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import "./ConfigurationsPage.css";

function ConfigurationsPage() {
  const {
    showAuditValues,
    discountQuantityInput = "released",
    defaultReleaseMotiveId = "",
    defaultGlosaMotiveId = "",
    honorariaExpenseTypeId = "",
    showProfileSwitcher = true,
    loading,
    saving,
    error,
    updateShowAuditValues,
    updateDiscountQuantityInput,
    updateDefaultReleaseMotiveId,
    updateDefaultGlosaMotiveId,
    updateHonorariaExpenseTypeId,
    updateShowProfileSwitcher,
  } = useInterfaceConfiguration();
  const [defaultMotivesResult, setDefaultMotivesResult] = useState(null);
  const [honorariaRevenueGroupsResult, setHonorariaRevenueGroupsResult] = useState(null);
  const defaultMotiveType = discountQuantityInput === "released" ? "N" : "S";
  const defaultMotiveId =
    discountQuantityInput === "released" ? defaultGlosaMotiveId : defaultReleaseMotiveId;
  const defaultMotiveName = discountQuantityInput === "released" ? "glosa" : "liberação";
  const updateDefaultMotive =
    discountQuantityInput === "released"
      ? updateDefaultGlosaMotiveId
      : updateDefaultReleaseMotiveId;

  useEffect(() => {
    let active = true;
    getAuditDiscountReasons(defaultMotiveType)
      .then((motives) => {
        if (active) {
          setDefaultMotivesResult({
            motiveType: defaultMotiveType,
            motives,
            error: "",
          });
        }
      })
      .catch(() => {
        if (active) {
          setDefaultMotivesResult({
            motiveType: defaultMotiveType,
            motives: [],
            error: `Não foi possível carregar os motivos de ${defaultMotiveName}.`,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [defaultMotiveName, defaultMotiveType]);
  useEffect(() => {
    let active = true;
    getHonorariaRevenueGroups()
      .then((groups) => {
        if (active) setHonorariaRevenueGroupsResult({ groups, error: "" });
      })
      .catch(() => {
        if (active) {
          setHonorariaRevenueGroupsResult({
            groups: [],
            error: "Não foi possível carregar os grupos de receita.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const honorariaRevenueGroups = honorariaRevenueGroupsResult?.groups || [];
  const honorariaRevenueGroupsLoading = honorariaRevenueGroupsResult === null;
  const honorariaRevenueGroupsError = honorariaRevenueGroupsResult?.error || "";
  const isDefaultMotiveResultCurrent = defaultMotivesResult?.motiveType === defaultMotiveType;
  const defaultMotives = isDefaultMotiveResultCurrent ? defaultMotivesResult.motives : [];
  const defaultMotivesLoading = !isDefaultMotiveResultCurrent;
  const defaultMotivesError = isDefaultMotiveResultCurrent ? defaultMotivesResult.error : "";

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
              <small>
                Configuração geral para todos os usuários: escolha se a ação informa a quantidade
                glosada ou liberada.
              </small>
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

          <label className="interface-configuration-option interface-configuration-option--select">
            <span>
              <strong>Motivo padrão de {defaultMotiveName}</strong>
              <small>
                Usado ao finalizar a etapa de Enfermagem para aplicar a decisão padrão aos itens
                pendentes. Selecione um motivo habilitado na aba “
                {defaultMotiveType === "S" ? "Motivos para Liberação" : "Motivos de Glosa"}”.
              </small>
            </span>
            <select
              aria-label={`Motivo padrão de ${defaultMotiveName}`}
              value={defaultMotiveId}
              disabled={saving || defaultMotivesLoading || !defaultMotives.length}
              onChange={(event) => updateDefaultMotive(event.target.value)}
            >
              <option value="">Selecione o motivo</option>
              {defaultMotives.map((motive) => (
                <option key={motive.id} value={motive.id}>
                  {motive.description}
                </option>
              ))}
            </select>
            {defaultMotivesLoading && (
              <small role="status">Carregando motivos de {defaultMotiveName}...</small>
            )}
            {!defaultMotivesLoading && !defaultMotivesError && !defaultMotives.length && (
              <small role="status">
                Nenhum motivo de {defaultMotiveName} ativo para esta conexão.
              </small>
            )}
            {defaultMotivesError && <small role="alert">{defaultMotivesError}</small>}
          </label>

          <label className="interface-configuration-option interface-configuration-option--select">
            <span>
              <strong>Tipo Despesa para Honorários</strong>
              <small>
                Seleciona o grupo de receita usado para classificar procedimentos como honorários.
              </small>
            </span>
            <select
              aria-label="Tipo Despesa para Honorários"
              value={honorariaExpenseTypeId}
              disabled={
                saving || honorariaRevenueGroupsLoading || !honorariaRevenueGroups.length
              }
              onChange={(event) => updateHonorariaExpenseTypeId(event.target.value)}
            >
              <option value="" disabled={Boolean(honorariaExpenseTypeId)}>
                Selecione o tipo de despesa
              </option>
              {honorariaRevenueGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.description} — NR {group.id}
                </option>
              ))}
            </select>
            {honorariaRevenueGroupsLoading && (
              <small role="status">Carregando grupos de receita...</small>
            )}
            {!honorariaRevenueGroupsLoading &&
              !honorariaRevenueGroupsError &&
              !honorariaRevenueGroups.length && (
                <small role="status">Nenhum grupo de receita ativo nesta conexão.</small>
              )}
            {honorariaRevenueGroupsError && (
              <small role="alert">{honorariaRevenueGroupsError}</small>
            )}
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
