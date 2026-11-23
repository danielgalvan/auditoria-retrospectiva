import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import BillingBatchData from "./BillingBatchData";

afterEach(() => {
  cleanup();
});

describe("BillingBatchData", () => {
  it("exibe os dados do lote e os identificadores da análise", () => {
    render(
      <BillingBatchData
        data={{
          batchNumber: "690",
          protocol: "1871",
          guideNumber: "295",
          providerGuideNumber: "6447874",
          providerBatchNumber: "131402",
          provider: "Hospital Cooperativa Exemplo",
          accountCooperators: [
            { accountNumber: "101", guideNumber: "295", cooperators: ["Dra. Ana Souza"] },
          ],
        }}
      />,
    );

    const batchRow = screen.getByText("Lote de análise").closest(".billing-batch-data-row");
    const protocolRow = screen.getByText("Protocolo").closest(".billing-batch-data-row");
    const guideRow = screen.getByText("Guia").closest(".billing-batch-data-row");
    const providerRow = screen.getByText("Prestador").closest(".billing-batch-data-row");
    const cooperatorRow = screen
      .getByText("Cooperado — Conta 101 · Guia 295")
      .closest(".billing-batch-data-row");
    expect(within(batchRow).getByText("690")).toBeInTheDocument();
    expect(within(protocolRow).getByText("1871")).toBeInTheDocument();
    expect(within(guideRow).getByText("295")).toBeInTheDocument();
    expect(within(providerRow).getByText("Hospital Cooperativa Exemplo")).toBeInTheDocument();
    expect(within(cooperatorRow).getByText("Dra. Ana Souza")).toBeInTheDocument();
    expect(providerRow).not.toBe(cooperatorRow);
    expect(screen.queryByText("Dt. início fat.")).not.toBeInTheDocument();
    expect(screen.queryByText("Dt. fim fat.")).not.toBeInTheDocument();
    expect(screen.queryByText("Guia Prestador")).not.toBeInTheDocument();
    expect(screen.queryByText("Lote Prestador")).not.toBeInTheDocument();
    expect(batchRow.compareDocumentPosition(protocolRow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(protocolRow.compareDocumentPosition(guideRow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("apresenta cada cooperado junto à conta e guia correspondentes", () => {
    render(
      <BillingBatchData
        data={{
          provider: "Hospital Cooperativa Exemplo",
          accountCooperators: [
            { accountNumber: "101", guideNumber: "G-1", cooperators: ["Dra. Ana Souza"] },
            { accountNumber: "102", guideNumber: "G-1", cooperators: ["Dr. Bruno Lima"] },
            { accountNumber: "103", guideNumber: "G-2", cooperators: [] },
            {
              accountNumber: "104",
              guideNumber: "G-3",
              cooperators: [],
              cooperatorStatus: "ambiguous",
            },
          ],
        }}
      />,
    );

    const providerRow = screen.getByText("Prestador").closest(".billing-batch-data-row");
    const firstRow = screen
      .getByText("Cooperado — Conta 101 · Guia G-1")
      .closest(".billing-batch-data-row");
    const secondRow = screen
      .getByText("Cooperado — Conta 102 · Guia G-1")
      .closest(".billing-batch-data-row");
    const emptyRow = screen
      .getByText("Cooperado — Conta 103 · Guia G-2")
      .closest(".billing-batch-data-row");
    expect(within(providerRow).getByText("Hospital Cooperativa Exemplo")).toBeInTheDocument();
    expect(within(firstRow).getByText("Dra. Ana Souza")).toBeInTheDocument();
    expect(within(secondRow).getByText("Dr. Bruno Lima")).toBeInTheDocument();
    expect(within(emptyRow).getByText("—")).toBeInTheDocument();
    const ambiguousRow = screen
      .getByText("Cooperado — Conta 104 · Guia G-3")
      .closest(".billing-batch-data-row");
    expect(within(ambiguousRow).getByText("Vínculo de cooperado ambíguo")).toBeInTheDocument();
  });

  it("apresenta a autorização de cada guia e identifica autorização ausente", () => {
    render(
      <BillingBatchData
        guideAuthorizations={[
          { guideNumber: "G-1", authorization: "A-1", requestNumber: "923" },
          { guideNumber: "G-2", authorization: "" },
        ]}
      />,
    );

    const row = screen.getByText("Autorização por guia").closest(".billing-batch-data-row");
    expect(
      within(row).getByText("Guia G-1: A-1 (Requisição: 923); Guia G-2: — (Requisição: —)"),
    ).toBeInTheDocument();
  });
});
