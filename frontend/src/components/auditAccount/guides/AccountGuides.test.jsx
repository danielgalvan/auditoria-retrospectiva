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
    expect(within(rows[2]).getAllByText("—")).toHaveLength(2);
    expect(screen.getByLabelText("Totais da aba")).toHaveTextContent("Quantidade total2");
  });

  it("seleciona uma guia sem propagar o clique para limpar a seleção", () => {
    render(<AccountGuides auditNumber={9885} items={[{ number: 13470, guideNumber: 295 }]} />);

    const row = screen.getAllByRole("row")[1];
    fireEvent.click(row);
    expect(row).toHaveClass("is-selected");
  });

  it("identifica guias de auditoria antecipada com status, solicitante e data de solicitação", () => {
    render(
      <AccountGuides
        auditNumber={3702}
        items={[]}
        advanceGuides={[
          {
            sequence: "291",
            guideNumber: "4501",
            provider: "Hospital X",
            status: "1",
            requestedAt: "2026-10-22T16:09:00",
          },
          {
            sequence: "292",
            status: "9",
            requestedAt: "data desconhecida",
          },
          { sequence: "293", status: " " },
        ]}
      />,
    );

    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(within(rows[1]).getByText("—")).toBeInTheDocument();
    expect(within(rows[1]).getByText("4501")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Auditoria antecipada")).toBeInTheDocument();
    expect(within(rows[1]).getByLabelText("Autorizada")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Hospital X").closest("td")).toHaveAttribute(
      "title",
      "Prestador solicitante",
    );
    expect(within(rows[1]).getByText("22/10/2026").closest("td")).toHaveAttribute(
      "title",
      "Data da solicitação",
    );
    expect(within(rows[2]).getByLabelText("Status Tasy: 9")).toBeInTheDocument();
    expect(within(rows[2]).getByText("data desconhecida")).toBeInTheDocument();
    expect(within(rows[3]).getByLabelText("Status Tasy: não informado")).toBeInTheDocument();
    expect(screen.getByLabelText("Totais da aba")).toHaveTextContent("Quantidade total3");
  });
});
