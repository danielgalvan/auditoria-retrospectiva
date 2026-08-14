import { useState } from "react";

import "./AccountTabs.css";

const tabs = [
  "Conta geral", "Guias", "Procedimentos", "Pacotes", "Diárias", "Taxas",
  "Materiais", "Medicamentos", "OPM", "Gases", "Proc. hemoterápicos",
  "Honorários", "Itens glosados", "Aud. antecipada",
];

function AccountTabs() {
  const [activeTab, setActiveTab] = useState("Conta geral");

  return (
    <nav className="account-tabs" aria-label="Seções da conta">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          className={activeTab === tab ? "is-active" : ""}
          onClick={() => setActiveTab(tab)}
        >
          {tab}
        </button>
      ))}
    </nav>
  );
}

export default AccountTabs;
