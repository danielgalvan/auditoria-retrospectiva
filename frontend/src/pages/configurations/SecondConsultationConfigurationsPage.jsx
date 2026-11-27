import { useEffect, useState } from "react";

import { useInterfaceConfiguration } from "../../contexts/interfaceConfiguration";
import { getAuditDiscountReasons } from "../../services/audit/discounts/auditDiscountReasonsService";

function DefaultMotiveField({
  label,
  value,
  motives,
  loading,
  saving,
  onChange,
  emptyMessage,
}) {
  return (
    <label className="interface-configuration-option interface-configuration-option--select">
      <span>
        <strong>Motivo padrão para {label}</strong>
        <small>
          O motivo configurado pelo gestor será usado nas ações de {label.toLowerCase()} da
          Auditoria Segunda Consulta.
        </small>
      </span>
      <select
        aria-label={`Motivo padrão para ${label} da Segunda Consulta`}
        value={value}
        disabled={loading || saving || !motives.length}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Selecione o motivo</option>
        {motives.map((motive) => (
          <option key={motive.id} value={motive.id}>
            {motive.description}
          </option>
        ))}
      </select>
      {loading && <small role="status">Carregando motivos de {label.toLowerCase()}...</small>}
      {!loading && !motives.length && <small role="status">{emptyMessage}</small>}
    </label>
  );
}

function SecondConsultationConfigurationsPage() {
  const {
    defaultSecondConsultationGlosaMotiveId = "",
    defaultSecondConsultationReleaseMotiveId = "",
    loading,
    saving,
    error,
    updateDefaultSecondConsultationGlosaMotiveId,
    updateDefaultSecondConsultationReleaseMotiveId,
  } = useInterfaceConfiguration();
  const [motivesResult, setMotivesResult] = useState(null);

  useEffect(() => {
    let active = true;

    Promise.all([getAuditDiscountReasons("N"), getAuditDiscountReasons("S")])
      .then(([glosaMotives, releaseMotives]) => {
        if (active) setMotivesResult({ glosaMotives, releaseMotives, error: "" });
      })
      .catch(() => {
        if (active) {
          setMotivesResult({
            glosaMotives: [],
            releaseMotives: [],
            error: "Não foi possível carregar os motivos de glosa e liberação do Tasy.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const glosaMotives = motivesResult?.glosaMotives || [];
  const releaseMotives = motivesResult?.releaseMotives || [];
  const motivesLoading = motivesResult === null;
  const motivesError = motivesResult?.error || "";

  return (
    <section className="card-container interface-configurations">
      <h2>Auditoria Segunda Consulta</h2>
      {error && (
        <p className="interface-configurations-error" role="alert">
          {error}
        </p>
      )}
      {motivesError && (
        <p className="interface-configurations-error" role="alert">
          {motivesError}
        </p>
      )}
      <div className="interface-configuration-options">
        <DefaultMotiveField
          label="Glosar"
          value={defaultSecondConsultationGlosaMotiveId}
          motives={glosaMotives}
          loading={motivesLoading}
          saving={loading || saving}
          onChange={updateDefaultSecondConsultationGlosaMotiveId}
          emptyMessage="Nenhum motivo de glosa ativo para esta conexão."
        />
        <DefaultMotiveField
          label="Liberar"
          value={defaultSecondConsultationReleaseMotiveId}
          motives={releaseMotives}
          loading={motivesLoading}
          saving={loading || saving}
          onChange={updateDefaultSecondConsultationReleaseMotiveId}
          emptyMessage="Nenhum motivo de liberação ativo para esta conexão."
        />
        {saving && <span role="status">Salvando...</span>}
      </div>
    </section>
  );
}

export default SecondConsultationConfigurationsPage;
