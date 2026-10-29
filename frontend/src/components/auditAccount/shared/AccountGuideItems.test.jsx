import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountDailies from "../dailies/AccountDailies";
import AccountFees from "../fees/AccountFees";
import AccountGases from "../gases/AccountGases";
import AccountHemotherapy from "../hemotherapy/AccountHemotherapy";
import AccountMedications from "../medications/AccountMedications";
import AccountMaterials from "../materials/AccountMaterials";
import AccountOpme from "../opme/AccountOpme";
import AccountPackages from "../packages/AccountPackages";
import AccountProcedures from "../procedures/AccountProcedures";
import { InterfaceConfigurationContext } from "../../../contexts/interfaceConfiguration";

const ITEMS = [
  "Taxa de sala",
  "Taxa de recuperação",
  "Ar comprimido por hora",
  "Ar comprimido por minuto",
  "Oxigênio por hora",
  "Oxigênio por minuto",
].map((type, index) => ({
  id: String(index + 1),
  accountNumber: "13470",
  guideNumber: 349,
  guideLabel: "Guia de resumo de internação",
  guideStatus: "Autorizado",
  startDateTime: "04/07/2026 08:10",
  tableDescription: "TUSS",
  number: `60034${index}`,
  type,
  unitValue: 10,
  billedQuantity: 1,
  currentValue: 10,
  discountedItemQuantity: 0,
  auditedValue: 0,
  finalQuantity: 1,
  billingType: "Total",
  admissionType: "Cirúrgica",
}));

function renderGrid(Component, showAuditValues = true, items = ITEMS) {
  render(
    <InterfaceConfigurationContext.Provider value={{ showAuditValues, loading: false }}>
      <Component
        audit={{ provider: "Prestador de teste" }}
        items={items}
        isTotalDiscounted
        onDiscountItem={vi.fn()}
      />
    </InterfaceConfigurationContext.Provider>,
  );
}

afterEach(cleanup);

describe("AccountGuideItems nas abas de itens", () => {
  it.each([
    ["Taxas", AccountFees, "Tipo Faturamento", "Total"],
    ["Diárias", AccountDailies, "Tipo Internação", "Cirúrgica"],
    ["Procedimentos", AccountProcedures, "Guias na conta", "349"],
    ["Pacotes", AccountPackages, "Tipo Faturamento", "Pacote fechado"],
    ["Materiais", AccountMaterials, "Contratado", "Prestador de teste"],
    ["Medicamentos", AccountMedications, "Contratado", "Prestador de teste"],
    ["OPME", AccountOpme, "Contratado", "Prestador de teste"],
    ["Gases", AccountGases, "Contratado", "Prestador de teste"],
    ["Proc. hemoterápicos", AccountHemotherapy, "Contratado", "Prestador de teste"],
  ])(
    "%s inicia com a conta expandida e mantém todos os seis itens renderizados",
    (_, Component, detailLabel, detailValue) => {
      renderGrid(Component);

      const accountButton = screen.getByRole("button", { name: /Conta 13470/ });
      expect(accountButton).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText(detailLabel)).toBeInTheDocument();
      expect(screen.getAllByText(detailValue).length).toBeGreaterThan(0);
      expect(screen.getByText("Oxigênio por minuto")).toBeInTheDocument();
      expect(document.querySelector(".account-guides-list")).toHaveClass("has-expanded-guide");
      expect(document.querySelector(".account-item-table-scroll")).toBeInTheDocument();

      fireEvent.click(accountButton);
      expect(accountButton).toHaveAttribute("aria-expanded", "false");
      expect(document.querySelector(".account-guides-list")).not.toHaveClass("has-expanded-guide");
    },
    15_000,
  );

  it("mantém todas as linhas do card maior antes do próximo card", () => {
    const items = [
      ...ITEMS.slice(0, 5).map((item) => ({ ...item, accountNumber: "13470" })),
      { ...ITEMS[5], accountNumber: "13471" },
    ];

    renderGrid(AccountMaterials, true, items);

    const cards = document.querySelectorAll(".account-guides-list > .account-guide");
    expect(cards).toHaveLength(2);
    expect(cards[0].querySelector("tbody").children).toHaveLength(5);
    expect(cards[1].querySelector("tbody").children).toHaveLength(1);
    expect(within(cards[0]).getByText("Oxigênio por hora")).toBeInTheDocument();
    expect(within(cards[1]).getByText("Oxigênio por minuto")).toBeInTheDocument();
    expect(cards[0].nextElementSibling).toBe(cards[1]);
  });

  it.each([
    ["Taxas", AccountFees],
    ["Diárias", AccountDailies],
    ["Procedimentos", AccountProcedures],
    ["Pacotes", AccountPackages],
    ["Materiais", AccountMaterials],
    ["Medicamentos", AccountMedications],
    ["OPME", AccountOpme],
    ["Gases", AccountGases],
    ["Proc. hemoterápicos", AccountHemotherapy],
  ])("%s oculta valores e mantém colunas de quantidade", (_, Component) => {
    renderGrid(Component, false);

    expect(screen.getByRole("columnheader", { name: "Qtd. cobrada" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor unit." })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor total" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Valor glosa total" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor final" })).not.toBeInTheDocument();
  });

  it("agrupa materiais sem guia pela conta", () => {
    render(
      <AccountMaterials
        audit={{ provider: "Prestador de teste" }}
        items={ITEMS.map((item) => ({
          ...item,
          accountNumber: "12510",
          guideNumber: 12510,
          groupLabel: "Conta",
          guideLabel: "Materiais da conta",
          guideStatus: "",
        }))}
        isTotalDiscounted
        onDiscountItem={vi.fn()}
      />,
    );

    const accountButton = screen.getByRole("button", { name: /Conta 12510/ });
    expect(accountButton).toHaveAttribute("aria-expanded", "true");

    expect(screen.getByText("Oxigênio por minuto")).toBeInTheDocument();
    expect(screen.queryByText("Status não informado")).not.toBeInTheDocument();
  });

  it("informa o item selecionado para atualizar suas ocorrências", () => {
    const onSelectOccurrenceItem = vi.fn();
    render(
      <AccountProcedures
        audit={{ provider: "Prestador de teste" }}
        items={[{ ...ITEMS[0], procedureAccountId: "62442" }]}
        isTotalDiscounted
        onDiscountItem={vi.fn()}
        onSelectOccurrenceItem={onSelectOccurrenceItem}
      />,
    );

    fireEvent.click(screen.getByText("Taxa de sala").closest("tr"));

    expect(onSelectOccurrenceItem).toHaveBeenCalledWith(
      expect.objectContaining({ procedureAccountId: "62442" }),
    );
  });
});
