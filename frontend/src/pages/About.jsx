import "./About.css";

function About() {
  return (
    <main className="about-page">
      <section className="about-hero">
        <span className="about-eyebrow">AUDITORIA DE CONTAS MÉDICAS</span>
        <h1>Interface de Auditoria Retrospectiva</h1>
        <p>
          Uma experiência operacional unificada para apoiar a auditoria de contas, preservando
          rastreabilidade, governança e aderência aos processos da operação.
        </p>
      </section>

      <section className="about-grid">
        <Card
          title="Objetivo"
          text="Oferecer uma interface integrada ao TASY para suportar processos hoje executados em diferentes sistemas, mantendo continuidade operacional e conformidade regulatória."
        />
        <Card
          title="Princípio arquitetural"
          text="As regras de negócio permanecem no TASY. A interface consulta, apresenta informações, solicita operações e registra dados complementares."
        />
        <Card
          title="Escopo da solução"
          text="Filas, contas, itens, protocolos, alertas, autorizações, anexos, ocorrências, glosas, vias de acesso e histórico de auditoria."
        />
      </section>

      <section className="about-section about-two-columns">
        <div>
          <span className="about-eyebrow">INTEGRAÇÃO</span>
          <h2>Base de dados e serviços</h2>
          <p>
            O TASY e sua base Oracle são a fonte operacional da solução. Views, procedures, tabelas
            auxiliares e logs complementam a integração quando necessário.
          </p>
        </div>

        <div>
          <span className="about-eyebrow">GOVERNANÇA</span>
          <h2>Qualidade e segurança</h2>
          <ul>
            <li>Rastreabilidade das operações</li>
            <li>Validação de desempenho e concorrência</li>
            <li>Monitoramento e suporte assistido</li>
            <li>Homologação com usuários-chave</li>
          </ul>
        </div>
      </section>

      <footer className="about-version">
        <span>Auditoria Retrospectiva</span>
        <strong>Versão 1.0.0</strong>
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
