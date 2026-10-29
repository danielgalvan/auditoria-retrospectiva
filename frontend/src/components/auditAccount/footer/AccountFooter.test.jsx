import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AccountFooter from "./AccountFooter";
import AdvanceAuditFooterContext from "../advanceAudit/AdvanceAuditFooterContext";

describe("AccountFooter", () => {
  it("exibe totais zerados quando não há itens", () => {
    render(<AccountFooter items={[]} />);

    expect(screen.getByText("Quantidade total").nextElementSibling).toHaveTextContent("0");
    expect(screen.getAllByText(/R\$\s*0,00/)).toHaveLength(3);
    expect(screen.queryByText("Informar Valor")).not.toBeInTheDocument();
  });

  it("não mistura os totalizadores de guias antecipadas nas outras abas", () => {
    render(
      <AdvanceAuditFooterContext.Provider
        value={{
          activeTab: "Medicamentos",
          guides: [{ sequence: "291" }],
          items: [{ guideSequence: "291", requestedQuantity: 3, authorizedQuantity: 0 }],
        }}
      >
        <AccountFooter items={[]} showValues={false} showBillingTotals={false} />
      </AdvanceAuditFooterContext.Provider>,
    );

    expect(screen.queryByText("Auditoria antecipada")).not.toBeInTheDocument();
    expect(screen.queryByText("Qtd. solicitada")).not.toBeInTheDocument();
  });
});
