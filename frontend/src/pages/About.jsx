import "./About.css";
import packageInfo from "../../package.json";

function About() {
  return (
    <main className="about-page">
      <section className="about-hero">
        <span className="about-eyebrow">AUDITORIA DE CONTAS MÉDICAS</span>
        <h1>Interface de Auditoria Retrospectiva</h1>
        <p>
          Um ambiente para apoiar a auditoria retrospectiva de contas médicas e reunir processos
          hoje realizados no SAW, no UNIBEN e no Portal UNIBEN, integrado ao Tasy.
        </p>
      </section>

      <section className="about-grid">
        <Card
          title="Objetivo"
          text="Preservar recursos críticos da auditoria retrospectiva que não estão disponíveis nativamente no Tasy e apoiar a continuidade do trabalho dos auditores."
        />
        <Card
          title="Integração"
          text="O Tasy é o sistema transacional principal. A interface consulta seus dados e aciona operações por meio dos objetos do próprio sistema."
        />
        <Card
          title="Regras de negócio"
          text="As regras de auditoria e os cálculos ficam no Tasy. A interface não mantém regras paralelas de auditoria ou faturamento; os controles complementares usam objetos na base Oracle do Tasy."
        />
      </section>

      <footer className="about-version">
        <span>Auditoria Retrospectiva</span>
        <strong>Versão {packageInfo.version}</strong>
      </footer>
    </main>
  );
}

function Card({ title, text }) {
  return (
    <article className="about-card">
      <h2>{title}</h2>
      <p>{text}</p>
    </article>
  );
}

export default About;
