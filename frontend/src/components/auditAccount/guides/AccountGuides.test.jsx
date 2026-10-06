import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AccountGuides from "./AccountGuides";

afterEach(cleanup);

describe("AccountGuides", () => {
  it("agrupa guias por conta, deduplica itens e mostra prestador e data", () => {
    render(
      <AccountGuides
        auditNumber={9885}
        items={[
          {
            number: 13470,
            guideNumber: 295,
            guideSequence: 295,
            provider: "Hospital X",
            issuedDate: "05/10/2026",
            status: "V",
          },
          {
            number: 13470,
            guideNumber: 295,
            guideSequence: 295,
            provider: "Outro nome ignorado na duplicata",
            status: "E",
          },
          { number: 13528, guideSequence: 295, status: "desconhecido" },
          { number: 13528 },
        ]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Guias da análise nº 9885" })).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText("Hospital X")).toBeInTheDocument();
    expect(within(rows[1]).getByText("05/10/2026")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Informar Valor")).toBeInTheDocument();
    expect(within(rows[2]).getByText("—")).toBeInTheDocument();
    expect(screen.getByLabelText("Totais da aba")).toHaveTextContent("Quantidade total2");
  });

  it("seleciona uma guia sem propagar o clique para limpar a seleção", () => {
    render(<AccountGuides auditNumber={9885} items={[{ number: 13470, guideNumber: 295 }]} />);

    const row = screen.getAllByRole("row")[1];
    fireEvent.click(row);
    expect(row).toHaveClass("is-selected");
  });
});
