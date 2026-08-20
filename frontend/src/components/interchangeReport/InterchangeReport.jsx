import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getInterchangeReport } from "../../services/interchangeReportService";
import { getAuditorDoctors } from "../../services/auditorDoctorsService";
import "./InterchangeReport.css";

const questions = [
  "Procedimento principal realizado foi autorizado?",
  "Houve mudança de procedimento durante o atendimento?",
  "Quimioterápico foi liberado diferente do utilizado?",
  "Alterações de tratamento cirúrgico por adição de procedimento?",
  "Alterações de tratamento cirúrgico por exclusão de procedimento?",
  "Alterações de tratamento cirúrgico por modificação de técnica?",
  "Alterações de tratamento cirúrgico por adição de OPME?",
  "Alterações de tratamento cirúrgico por exclusão de OPME?",
];

function InterchangeReport() {
  const { auditNumber } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [doctors, setDoctors] = useState([]);

  useEffect(() => {
    getInterchangeReport(auditNumber).then(setReport).catch(console.error);
  }, [auditNumber]);

  useEffect(() => {
    getAuditorDoctors(true).then(setDoctors).catch(console.error);
  }, []);
  if (!report) return <p>Carregando relatório...</p>;
  return (
    <section className="interchange-report">
      <nav className="interchange-report-actions">
        <button onClick={() => navigate(`/audits/${auditNumber}`)}>
          ← Voltar
        </button>
      </nav>
      <h1>
        Relatório de Intercâmbio – Auditoria nº{" "}
        {String(auditNumber).padStart(4, "0")}
      </h1>
      <p>Formulário destinado a procedimentos a serem repassados.</p>
      <Block n="1" title="Dados da Conta">
        <Field label="Conta parcial" className="partial-account-field">
          <span className="report-radio-group">
            <label><input type="radio" name="parcial" defaultChecked={report.partialAccount} /> Sim</label>
            <label><input type="radio" name="parcial" defaultChecked={!report.partialAccount} /> Não</label>
          </span>
        </Field>
        <Field label="Período — início (data/hora)">
          <input className="report-date-input" type="datetime-local" defaultValue={report.periodStart} />
        </Field>
        <Field label="Período — fim (data/hora)">
          <input className="report-date-input" type="datetime-local" defaultValue={report.periodEnd} />
        </Field>
      </Block>
      <Block n="2" title="Identificação do Paciente">
        <Field label="Nome">
          <input defaultValue={report.patient.name} />
        </Field>
        <Field label="Nº G.I.G.">
          <input defaultValue={report.patient.gigNumber} />
        </Field>
        <Field label="Cód. beneficiário" hint="Código do beneficiário">
          <input defaultValue={report.patient.beneficiaryCode} />
        </Field>
        <Field label="Data/hora da internação">
          <input className="report-date-input" type="datetime-local" defaultValue={report.patient.admissionAt} />
        </Field>
        <Field label="Data/hora da alta">
          <input className="report-date-input" type="datetime-local" defaultValue={report.patient.dischargeAt} />
        </Field>
        <Field label="Idade">
          <input defaultValue={report.patient.age} />
        </Field>
      </Block>
      <Block n="3" title="Considerações sobre os procedimentos">
        <table>
          <thead>
            <tr>
              <th>Código do procedimento</th>
              <th>Descrição</th>
              <th>Data da realização</th>
            </tr>
          </thead>
          <tbody>
            {report.procedures.map((item) => (
              <tr key={item.code}>
                <td>
                  <input defaultValue={item.code} />
                </td>
                <td>
                  <input defaultValue={item.description} />
                </td>
                <td>
                  <input className="report-date-input" type="date" defaultValue={item.performedAt} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Block>
      <Block n="4" title="Informações sobre procedimentos">
        <div className="questions">
          {questions.map((question) => (
            <article key={question}>
              <b>{question}</b>
              <div>
                <input type="radio" name={question} /> Sim{" "}
                <input type="radio" name={question} defaultChecked /> Não{" "}
                <input type="datetime-local" aria-label="Data e tempo cirúrgico" />
              </div>
              <textarea placeholder="Descrição / justificativa" />
            </article>
          ))}
        </div>
      </Block>
      <Block n="5" title="Considerações sobre a internação" className="report-single-column">
        <Field label="Indicação de internação">
          <textarea placeholder="Máx. 4000 caracteres" />
        </Field>
        <Field label="Evolução clínica">
          <textarea placeholder="Máx. 4000 caracteres" />
        </Field>
        <Field label="Justificativa para utilização de leito de alto custo, UTI, isolamento, longa permanência">
          <textarea placeholder="Máx. 4000 caracteres" />
        </Field>
      </Block>
      <Block n="6" title="Utilizações">
        <table>
          <thead>
            <tr>
              <th>Utilizações relevantes</th>
              <th>Descrição / indicação</th>
              <th>Posologia</th>
              <th>Não se aplica</th>
            </tr>
          </thead>
          <tbody>
            {[
              "Antibióticos",
              "Antifúngicos",
              "Imunobiológicos",
              "Sangue e derivados",
              "OPME",
              "Nutrição",
              "Terapia renal substitutiva",
              "Curativos especiais",
              "Gasoterapia",
              "Anatomopatológico",
              "O2 hiperbárico",
            ].map((name) => (
              <tr key={name}>
                <td>{name}</td>
                <td>
                  <input placeholder="Descrição / indicação" />
                </td>
                <td>
                  <input placeholder="Posologia" />
                </td>
                <td>
                  <input type="checkbox" defaultChecked />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Block>
      <Block n="7" title="Auditoria">
        <Field label="Ações de auditoria já executadas">
          <textarea placeholder="Descreva as ações de auditoria realizadas..." />
        </Field>
      </Block>
      <Block n="8" title="Membro da Equipe">
        <Field label="Médico">
          <select className="report-select" defaultValue="">
            <option value="">Selecione...</option>
            {doctors.map((doctor) => (
              <option key={doctor.cd_medico} value={doctor.cd_medico}>
                {doctor.ds_nome} — {doctor.cd_crm}
              </option>
            ))}
          </select>
        </Field>
      </Block>
      <footer className="report-footer">
        <button onClick={() => navigate(`/audits/${auditNumber}`)}>
          Cancelar
        </button>
        <button onClick={() => window.print()}>
          Imprimir
        </button>
        <button className="save-report" onClick={() => window.print()}>
          Salvar em PDF
        </button>
      </footer>
    </section>
  );
}
function Block({ n, title, children, className = "" }) {
  return (
    <section className={`report-block ${className}`.trim()}>
      <h2>
        <span>{n}</span>
        {title}
      </h2>
      <div className="report-grid">{children}</div>
    </section>
  );
}
function Field({ label, hint, children, className = "" }) {
  return (
    <label className={className}>
      <small title={hint}>{label}</small>
      {children}
    </label>
  );
}
export default InterchangeReport;
