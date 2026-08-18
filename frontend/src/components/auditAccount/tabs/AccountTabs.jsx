import "./AccountTabs.css";

const tabs = [
  "Conta geral", "Guias", "Procedimentos", "Pacotes", "Diárias", "Taxas",
  "Materiais", "Medicamentos", "OPME", "Gases", "Proc. hemoterápicos",
  "Honorários", "Itens glosados", "Aud. antecipada",
];

function AccountTabs({ activeTab, onTabChange, hasData }) {
  return (
    <nav
      className="account-tabs"
      aria-label="Seções da conta"
      aria-busy={!hasData}
    >
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          title={
            tab === "Proc. hemoterápicos"
              ? "Procedimentos hemoterápicos"
              : tab === "Aud. antecipada"
                ? "Auditoria antecipada"
                : undefined
          }
          className={activeTab === tab ? "is-active" : ""}
          onClick={() => onTabChange(tab)}
        >
          {tab}
        </button>
      ))}
    </nav>
  );
}

export default AccountTabs;
