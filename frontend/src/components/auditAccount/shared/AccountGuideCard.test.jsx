import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountGuideCard from "./AccountGuideCard";

vi.mock("./AccountGuideItemsTable", () => ({
  default: ({ account }) => <div>Itens da conta {account.number}</div>,
}));

const account = {
  number: "13470",
  guideNumbers: ["295", "296"],
  providers: [{ code: "161", name: "Hospital Exemplo" }],
  totals: { billed: "3", discounted: "1", authorized: "2" },
  status: "Em análise",
  items: [],
};

function renderCard(status = account.status) {
  function ExpandableCard() {
    const [isExpanded, setIsExpanded] = useState(false);
    return (
      <AccountGuideCard
        account={{ ...account, status }}
        audit={{ provider: "Hospital Exemplo" }}
        details={[{ label: "Prestador", value: (audit) => audit.provider }]}
        columns={[]}
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded((expanded) => !expanded)}
        onSelectItem={vi.fn()}
        onDiscountItem={vi.fn()}
      />
    );
  }

  return render(<ExpandableCard />);
}

afterEach(cleanup);

describe("AccountGuideCard", () => {
  it.each([
    ["Pendente", "in-analysis"],
    ["Em análise", "in-analysis"],
    ["Impede análise", "denied"],
    ["Negada", "denied"],
    ["Status sem classificação", "unknown"],
  ])("apresenta o estado visual de %s", (status, statusClass) => {
    renderCard(status);

    expect(screen.getByText(status)).toHaveClass("guide-status", statusClass);
  });

  it("expande os dados e a tabela de itens ao abrir o cabeçalho", () => {
    renderCard("Análise concluída");
    const header = screen.getByRole("button", { name: /Conta 13470/ });

    expect(header).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Itens da conta 13470")).not.toBeInTheDocument();

    fireEvent.click(header);

    expect(header).toHaveTextContent(/Guias: 295, 296/);
    expect(header).toHaveTextContent(/Prestador: 161 — Hospital Exemplo/);
    expect(header).toHaveTextContent(/Qtd. cobrada: 3 \| Qtd. glosada: 1 \| Qtd. autorizada: 2/);
    expect(screen.getByText("Itens da conta 13470")).toBeVisible();
  });
});
