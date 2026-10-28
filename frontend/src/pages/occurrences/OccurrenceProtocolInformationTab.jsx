import { useCallback, useEffect, useRef, useState } from "react";

import {
  getOccurrenceProtocolInformation,
  saveOccurrenceProtocolInformation,
} from "../../services/admin/catalogs/occurrenceProtocolInformationService";
import "./OccurrenceProtocolInformationTab.css";

const FIELDS = [
  {
    key: "technicalDescription",
    visibleKey: "showTechnicalDescription",
    label: "Descrição Técnica",
  },
  { key: "indications", visibleKey: "showIndications", label: "Indicações" },
  { key: "releaseCriteria", visibleKey: "showReleaseCriteria", label: "Critérios de Liberação" },
  {
    key: "remunerationCriteria",
    visibleKey: "showRemunerationCriteria",
    label: "Critérios de Remuneração",
  },
  {
    key: "exchangeRemunerationCriteria",
    visibleKey: "showExchangeRemunerationCriteria",
    label: "Critérios de Remuneração de Intercâmbio",
  },
  { key: "references", visibleKey: "showReferences", label: "Referências" },
];

const EMPTY_INFORMATION = Object.fromEntries(
  FIELDS.flatMap(({ key, visibleKey }) => [
    [key, ""],
    [visibleKey, false],
  ]),
);

function formatDateTime(value) {
  if (!value) return "Ainda não cadastrado";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(date);
}

function OccurrenceProtocolInformationTab({ occurrenceSequence, occurrenceType, isActive }) {
  const [information, setInformation] = useState(EMPTY_INFORMATION);
  const [metadata, setMetadata] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const loadedSequence = useRef(null);

  const loadInformation = useCallback(
    async (isCurrent = () => true) => {
      if (isCurrent()) setLoading(true);
      setLoadError("");
      try {
        const result = await getOccurrenceProtocolInformation(occurrenceSequence);
        if (!isCurrent()) return;
        loadedSequence.current = occurrenceSequence;
        setInformation(
          Object.fromEntries(
            FIELDS.flatMap(({ key, visibleKey }) => [
              [key, result[key] || ""],
              [visibleKey, Boolean(result[visibleKey])],
            ]),
          ),
        );
        setMetadata({
          createdAt: result.createdAt,
          createdBy: result.createdBy,
          reviewedAt: result.reviewedAt,
          reviewedBy: result.reviewedBy,
        });
      } catch (requestError) {
        if (isCurrent()) {
          loadedSequence.current = null;
          setLoadError(requestError.message || "Não foi possível carregar as informações.");
        }
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [occurrenceSequence],
  );

  useEffect(() => {
    if (!isActive || occurrenceType !== "P") return undefined;
    if (loadedSequence.current === occurrenceSequence) return undefined;
    let active = true;
    void loadInformation(() => active);
    return () => {
      active = false;
    };
  }, [isActive, loadInformation, occurrenceSequence, occurrenceType]);

  function updateField(key, value) {
    setInformation((current) => ({ ...current, [key]: value }));
    setFeedback("");
  }

  async function handleSave(event) {
    event.preventDefault();
    if (saving || loading) return;
    setSaving(true);
    setError("");
    setFeedback("");
    try {
      const result = await saveOccurrenceProtocolInformation(occurrenceSequence, information);
      setInformation(
        Object.fromEntries(
          FIELDS.flatMap(({ key, visibleKey }) => [
            [key, result[key] || ""],
            [visibleKey, Boolean(result[visibleKey])],
          ]),
        ),
      );
      setMetadata({
        createdAt: result.createdAt,
        createdBy: result.createdBy,
        reviewedAt: result.reviewedAt,
        reviewedBy: result.reviewedBy,
      });
      setFeedback("Informações do protocolo salvas.");
    } catch (saveError) {
      setError(saveError.message || "Não foi possível salvar as informações.");
    } finally {
      setSaving(false);
    }
  }

  if (occurrenceType !== "P") {
    return (
      <p className="occurrence-protocol-information__message">
        As informações de exibição são configuradas para ocorrências classificadas como Protocolo.
      </p>
    );
  }

  return (
    <form className="occurrence-protocol-information" onSubmit={handleSave}>
      <div className="occurrence-protocol-information__metadata" aria-label="Auditoria do cadastro">
        <div>
          <span>Data início</span>
          <strong>{formatDateTime(metadata.createdAt)}</strong>
        </div>
        <div>
          <span>Criado por</span>
          <strong>{metadata.createdBy || "Ainda não cadastrado"}</strong>
        </div>
        <div>
          <span>Data revisão</span>
          <strong>{formatDateTime(metadata.reviewedAt)}</strong>
        </div>
        <div>
          <span>Atualizado por</span>
          <strong>{metadata.reviewedBy || "Ainda não cadastrado"}</strong>
        </div>
      </div>

      {loading ? (
        <p className="occurrence-protocol-information__message" role="status">
          Carregando informações do protocolo…
        </p>
      ) : loadError ? (
        <div className="occurrence-protocol-information__message is-error" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={() => void loadInformation()}>
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="occurrence-protocol-information__table-wrap">
          <table className="occurrence-protocol-information__table">
            <thead>
              <tr>
                <th scope="col">Campo</th>
                <th scope="col">Conteúdo</th>
                <th scope="col">Visualizar</th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map(({ key, visibleKey, label }) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  <td>
                    <textarea
                      aria-label={label}
                      value={information[key]}
                      onChange={(event) => updateField(key, event.target.value)}
                      rows={4}
                    />
                  </td>
                  <td className="occurrence-protocol-information__visibility-cell">
                    <label className="occurrence-protocol-information__switch">
                      <input
                        type="checkbox"
                        checked={information[visibleKey]}
                        onChange={(event) => updateField(visibleKey, event.target.checked)}
                        aria-label={`Visualizar ${label} no protocolo`}
                      />
                      <span
                        className="occurrence-protocol-information__switch-track"
                        aria-hidden="true"
                      />
                      <span>Visualizar</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && (
        <p className="occurrence-protocol-information__message is-error" role="alert">
          {error}
        </p>
      )}
      {feedback && (
        <p className="occurrence-protocol-information__message is-success" role="status">
          {feedback}
        </p>
      )}

      <div className="occurrence-protocol-information__actions">
        <button type="submit" disabled={loading || saving || Boolean(loadError)}>
          {saving ? "Salvando…" : "Salvar informações"}
        </button>
      </div>
    </form>
  );
}

export default OccurrenceProtocolInformationTab;
