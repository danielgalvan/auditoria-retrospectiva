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
        }}
      />,
    );

    const batchRow = screen.getByText("Lote de análise").closest(".billing-batch-data-row");
    const protocolRow = screen.getByText("Protocolo").closest(".billing-batch-data-row");
    const guideRow = screen.getByText("Guia").closest(".billing-batch-data-row");
    expect(within(batchRow).getByText("690")).toBeInTheDocument();
    expect(within(protocolRow).getByText("1871")).toBeInTheDocument();
    expect(within(guideRow).getByText("295")).toBeInTheDocument();
    expect(screen.queryByText("Dt. início fat.")).not.toBeInTheDocument();
    expect(screen.queryByText("Dt. fim fat.")).not.toBeInTheDocument();
    expect(screen.queryByText("Guia Prestador")).not.toBeInTheDocument();
    expect(screen.queryByText("Lote Prestador")).not.toBeInTheDocument();
    expect(batchRow.compareDocumentPosition(protocolRow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(protocolRow.compareDocumentPosition(guideRow)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
