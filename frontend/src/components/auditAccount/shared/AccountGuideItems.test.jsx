import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountDailies from "../dailies/AccountDailies";
import AccountFees from "../fees/AccountFees";

const ITEMS = [
  "Taxa de sala",
  "Taxa de recuperação",
  "Ar comprimido por hora",
  "Ar comprimido por minuto",
  "Oxigênio por hora",
  "Oxigênio por minuto",
].map((type, index) => ({
  id: String(index + 1),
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

function renderGrid(Component) {
  render(
    <Component
      audit={{ provider: "Prestador de teste" }}
      items={ITEMS}
      isTotalDiscounted
      onDiscountItem={vi.fn()}
    />,
  );
}

afterEach(cleanup);

describe("AccountGuideItems nas abas Taxas e Diárias", () => {
  it.each([
    ["Taxas", AccountFees, "Tipo Faturamento", "Total"],
    ["Diárias", AccountDailies, "Tipo Internação", "Cirúrgica"],
  ])(
    "%s expande a guia e mantém todos os seis itens na grid rolável",
    (_, Component, detailLabel, detailValue) => {
      renderGrid(Component);

      const guideButton = screen.getByRole("button", { name: /Guia 349/ });
      expect(guideButton).toHaveAttribute("aria-expanded", "false");

      fireEvent.click(guideButton);

      expect(guideButton).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText(detailLabel)).toBeInTheDocument();
      expect(screen.getByText(detailValue)).toBeInTheDocument();
      expect(screen.getByText("Oxigênio por minuto")).toBeInTheDocument();
      expect(document.querySelector(".account-guides-list")).toHaveClass(
        "has-expanded-guide",
      );
      expect(document.querySelector(".account-item-table-scroll")).toBeInTheDocument();

      fireEvent.click(guideButton);
      expect(guideButton).toHaveAttribute("aria-expanded", "false");
      expect(document.querySelector(".account-guides-list")).not.toHaveClass(
        "has-expanded-guide",
      );
    },
  );
});
