import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  createInterchangeReportData,
  getInterchangeReportDetail,
  updateInterchangeReportData,
} from "../../services/interchangeReportDataService";
import { getInterchangeProcedureOrigins } from "../../services/interchangeProcedureOriginsService";
import { searchInterchangeProcedures } from "../../services/interchangeProceduresService";
import "./InterchangeReport.css";

function toInputDate(value) {
  if (!value || value === "N/A") return "";
  const [day, month, year] = value.split("/");
  return day && month && year ? `${year}-${month}-${day}` : "";
}

function InterchangeReportDetail() {
  const { auditNumber, nrSequencia } = useParams();
  const navigate = useNavigate();
  const isNew = nrSequencia === "new";
  const [form, setForm] = useState(() => (isNew ? { procedureOrigin: "", procedureDate: "" } : null));
  const [origins, setOrigins] = useState([]);
  const [procedureSearch, setProcedureSearch] = useState("");
  const [selectedProcedure, setSelectedProcedure] = useState(null);
  const [procedureSuggestions, setProcedureSuggestions] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isNew) {
      return undefined;
    }

    getInterchangeReportDetail(auditNumber, nrSequencia)
      .then((item) => {
        setForm({
          procedureOrigin: item.procedureOrigin === "N/A" ? "" : item.procedureOrigin,
          procedureDate: toInputDate(item.procedureDate),
        });
        setProcedureSearch(
          [item.procedureCode, item.procedureDescription]
            .filter((value) => value !== "N/A")
            .join(" – "),
        );
      })
      .catch((error) => console.error("Erro ao carregar procedimento do relatório:", error));
  }, [auditNumber, isNew, nrSequencia]);

  useEffect(() => {
    getInterchangeProcedureOrigins()
      .then(setOrigins)
      .catch((error) => console.error("Erro ao carregar origens de procedimento:", error));
  }, []);

  useEffect(() => {
    const term = procedureSearch.trim();
    if (!form?.procedureOrigin || selectedProcedure || term.length < 2) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      searchInterchangeProcedures(form.procedureOrigin, term)
        .then(setProcedureSuggestions)
        .catch((error) => {
          console.error("Erro ao buscar procedimentos:", error);
          setProcedureSuggestions([]);
        });
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [form?.procedureOrigin, procedureSearch, selectedProcedure]);

  function returnToReport() {
    navigate(`/audits/${auditNumber}/interchange-report`);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const typedCode = procedureSearch.trim().split(/\s*[–-]\s*/)[0].trim();
    let procedure = selectedProcedure;
    if (!procedure) {
      const procedures = await searchInterchangeProcedures(form.procedureOrigin, typedCode);
      procedure = procedures.find((item) => item.code.toUpperCase() === typedCode.toUpperCase());
      if (!procedure) return;
    }

    setIsSaving(true);
    try {
      const data = {
        ...form,
        procedureCode: procedure.code,
      };
      if (isNew) {
        await createInterchangeReportData(auditNumber, data);
      } else {
        await updateInterchangeReportData(auditNumber, nrSequencia, data);
      }
      returnToReport();
    } catch (error) {
      console.error("Erro ao salvar procedimento do relatório:", error);
    } finally {
      setIsSaving(false);
    }
  }

  if (!form) return <p>Carregando procedimento...</p>;

  function selectProcedure(procedure) {
    setSelectedProcedure(procedure);
    setProcedureSearch(`${procedure.code} – ${procedure.description}`);
    setProcedureSuggestions([]);
  }

  return (
    <section className="interchange-report">
      <header className="interchange-report-header">
        <button type="button" onClick={returnToReport}>← Voltar</button>
        <h1>{isNew ? "Adicionar dados ao relatório" : "Editar dados do relatório"} – Auditoria nº {auditNumber}</h1>
      </header>
      <section className="interchange-report-data interchange-report-detail">
        <h2>Considerações sobre os Procedimentos</h2>
        <form onSubmit={handleSubmit}>
          <label>
            <span><b>*</b> Origem</span>
            <select
              required
              value={form.procedureOrigin}
              onChange={(event) => {
                setForm({ ...form, procedureOrigin: event.target.value });
                setProcedureSearch("");
                setSelectedProcedure(null);
                setProcedureSuggestions([]);
              }}
            >
              <option value="">---</option>
              {origins.map((origin) => (
                <option key={origin.value} value={origin.value}>{origin.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span><b>*</b> Código procedimentos terapêuticos ou cirúrgicos autorizados</span>
            <div className="interchange-procedure-autocomplete">
              <input
                required
                value={procedureSearch}
                onChange={(event) => {
                  setProcedureSearch(event.target.value);
                  setSelectedProcedure(null);
                  if (event.target.value.trim().length < 2) setProcedureSuggestions([]);
                }}
              />
              {procedureSuggestions.length > 0 && (
                <ul>
                  {procedureSuggestions.map((procedure) => (
                    <li key={procedure.code}>
                      <button type="button" onClick={() => selectProcedure(procedure)}>
                        {procedure.code} – {procedure.description}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </label>
          <label>
            <span>Data realização</span>
            <input
              type="date"
              value={form.procedureDate}
              onChange={(event) => setForm({ ...form, procedureDate: event.target.value })}
            />
          </label>
          <div className="interchange-report-detail-actions">
            <button type="button" onClick={returnToReport}>Cancelar</button>
            <button type="submit" disabled={isSaving}>
              {isSaving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </section>
    </section>
  );
}

export default InterchangeReportDetail;
